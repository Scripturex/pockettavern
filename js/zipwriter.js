// A small ZIP writer (stored entries, UTF-8 names). Builds the archive as a Blob from parts,
// so large exports don't need one big buffer. Used for "Export for SillyTavern (.zip)".

const enc = new TextEncoder();

let CRC_TABLE = null;
function crcTable() {
  if (CRC_TABLE) return CRC_TABLE;
  CRC_TABLE = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    CRC_TABLE[n] = c >>> 0;
  }
  return CRC_TABLE;
}
function crc32(bytes) {
  const t = crcTable();
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** DOS date/time for the entry headers. */
function dosTime(d) {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: (Math.max(0, d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

export class ZipWriter {
  constructor() {
    this.parts = [];
    this.central = [];
    this.offset = 0;
    this.names = new Set();
    this.when = dosTime(new Date());
  }

  /** A path inside the archive that isn't taken yet ("a.png" → "a (2).png"). */
  unique(path) {
    if (!this.names.has(path.toLowerCase())) return path;
    const m = path.match(/^(.*?)(\.[^./]+)?$/);
    for (let i = 2; ; i++) {
      const p = `${m[1]} (${i})${m[2] || ''}`;
      if (!this.names.has(p.toLowerCase())) return p;
    }
  }

  /** Add a file. data: string, Uint8Array, ArrayBuffer or Blob. Returns the path used. */
  async add(path, data) {
    path = this.unique(path.replace(/\\/g, '/').replace(/^\/+/, ''));
    this.names.add(path.toLowerCase());
    let bytes;
    if (typeof data === 'string') bytes = enc.encode(data);
    else if (data instanceof Uint8Array) bytes = data;
    else if (data instanceof ArrayBuffer) bytes = new Uint8Array(data);
    else bytes = new Uint8Array(await data.arrayBuffer());
    const name = enc.encode(path);
    const crc = crc32(bytes);
    const size = bytes.length;
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true); // version needed
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true); // stored
    local.setUint16(10, this.when.time, true);
    local.setUint16(12, this.when.date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, size, true);
    local.setUint32(22, size, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    this.parts.push(local.buffer, name, bytes);

    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true);
    cen.setUint16(4, 20, true);
    cen.setUint16(6, 20, true);
    cen.setUint16(8, 0x0800, true);
    cen.setUint16(10, 0, true);
    cen.setUint16(12, this.when.time, true);
    cen.setUint16(14, this.when.date, true);
    cen.setUint32(16, crc, true);
    cen.setUint32(20, size, true);
    cen.setUint32(24, size, true);
    cen.setUint16(28, name.length, true);
    cen.setUint32(42, this.offset, true);
    this.central.push(cen.buffer, name);
    this.offset += 30 + name.length + size;
    if (this.offset > 0xfffffff0) throw new Error('The export is too big for one zip file (over 4 GB).');
    return path;
  }

  /** The finished archive. */
  finish() {
    const cdSize = this.central.reduce((n, p) => n + (p.byteLength ?? p.length), 0);
    const count = this.central.length / 2;
    if (count > 0xffff) throw new Error('Too many files for one zip (over 65,535).');
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, count, true);
    end.setUint16(10, count, true);
    end.setUint32(12, cdSize, true);
    end.setUint32(16, this.offset, true);
    return new Blob([...this.parts, ...this.central, end.buffer], { type: 'application/zip' });
  }
}
