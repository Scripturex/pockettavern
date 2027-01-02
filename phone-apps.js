import { MORE } from './more-list.js';
import { activeHubs } from './app-hubs.js';
// Virtual applications share saved data; installation controls access and activity.
export const PHONE_APPS = [
    ['list','Messages','Messages','fa-comment-dots','#45b878','Texts, groups and forwarding','SMS, groups and forwards'],
    ['phone','Phone','Phone','fa-phone','#43b585','Calls and call history','Calls and call history'],
    ['contacts','Contacts','Contacts','fa-address-book','#7d91aa','Contacts and avatars','Contacts and avatars'],
    ['tw','X','X','fa-x-twitter','#313a46','Posts and discussions','Posts and conversations'],
    ['ig','Instagram','Instagram','fa-instagram','#d45a95','Feed, stories and Direct','Feed, stories and Direct'],
    ['chans','Channels','Channels','fa-paper-plane','#4ba7dc','Follows and your own channels','Subscriptions and your channels'],
    ['discord','Discord','Discord','fa-discord','#7775e6','Servers and chatting','Servers and conversations'],
    ['twitch','Twitch','Twitch','fa-twitch','#a167e8','Live streams','Live streams'],
    ['tinder','Tinder','Tinder','fa-fire','#ee737e','Dating and matches','Dating and matches'],
    ['of','OnlyFans','OnlyFans','fa-heart','#53b5d1','Posts and subscribers','Posts and subscribers'],
    ['bank','Bank','Bank','fa-wallet','#70a2cd','Accounts, transfers and debts','Accounts, transfers and payments'],
    ['shop','Amazon','Amazon','fa-bag-shopping','#ce9aab','Shopping and delivery','Shopping and delivery'],
    ['casino','Casino','Casino','fa-dice','#b78bcd','Games and bets','Games and bets'],
    ['browser','Safari','Safari','fa-compass','#5eabe0','Search, news and websites','Search, news and websites'],
    ['maps','Maps','Maps','fa-map-location-dot','#78b991','Places and routes','Places and routes'],
    ['notes','Notes','Notes','fa-note-sticky','#cab76b','Notes for yourself and the story','Personal and shared notes'],
    ['calendar','Calendar','Calendar','fa-calendar-days','#cc8293','Plans and events','Plans and events'],
    ['events','Events','Events','gp-event-sparkles','#ae8acb','Events and offers','Story events and offers'],
    ['music','Spotify','Spotify','fa-spotify','#1db954','Playlists and music','Playlists and music'],
    ['obgyn','OBGYN','OBGYN','fa-person-pregnant','#e86a9a','Cycle, pregnancy and your doctor','Cycle, pregnancy and your doctor'],
    ['snap','Snapchat','Snapchat','fa-snapchat','#f7e600','Snaps, streaks and stories','Snaps, streaks and stories'],
    ['door','Doorbell','Doorbell','fa-video','#3b82f6','Who is at your door','Who is at your door'],
    ['tarot','Tarot','Tarot','fa-moon','#7c3aed','Daily cards and spreads','Daily cards and spreads'],
    ['couple','Couples','Couples','fa-heart','#f43f5e','Just for you two','Just for you two'],
    ['wedding','Wedding','Wedding','fa-ring','#d9a5b3','Plan the big day','Plan the big day'],
    ['netflix','Netflix','Netflix','fa-film','#e50914','Shows and movies','Shows, movies and watch parties'],
    ['food','DoorDash','DoorDash','fa-burger','#ff3008','Food delivery','Food delivery'],
    ['findmy','Find My','Find My','fa-location-crosshairs','#34c759','Where your people are','Where your people are'],
    ['camera','Camera','Camera','fa-camera','#5b5b66','Camera and photos','Camera and photos'],
    ['weather','Weather','Weather','fa-cloud-moon','#3d7bd9','Forecast and moon','Forecast and moon phase'],
    ['health','Health','Health','fa-heart-pulse','#ff375f','Steps, sleep and mood','Steps, sleep and mood'],
    ['stores','Stores','Stores','fa-magnifying-glass-location','#f59e0b','Find any store that delivers','Search any store that delivers'],
    ['cash','Cash App','Cash App','fa-dollar-sign','#00d64f','Transfers and requests','Send and request money'],
    ['stocks','Stocks','Stocks & Crypto','fa-chart-line','#111827','Stocks and crypto','Stocks and crypto'],
    ['bets','Bets','Sports Betting','fa-football','#16a34a','Sports betting','Sports betting'],
    ['gigs','Gigs','Gig Jobs','fa-briefcase','#0ea5e9','Side gigs','Side hustles'],
    ['burner','Burner','Burner Number','fa-user-secret','#374151','Anonymous number','Anonymous second number'],
    ['snoop','Snoop','Snoop','fa-eye','#7c3aed','Look anyone up','Look anyone up'],
    ['horoscope','Horoscope','Horoscope','fa-moon','#6d28d9','Horoscope','Daily horoscope'],
    ['tod','Truth or Dare','Truth or Dare','fa-fire-flame-simple','#e11d48','Truth or dare','Play over text'],
    ['pet','Pet','Virtual Pet','fa-paw','#a78bfa','Creepy pet','Your spooky pet'],
    ['voicemail','Voicemail','Voicemail','fa-voicemail','#64748b','Voicemail','Voicemail'],
    ['cryptids','Cryptid Map','Cryptid Map','fa-ghost','#15803d','Cryptid map','Local sightings'],
    ['dreams','Dreams','Dream Journal','fa-cloud-moon-rain','#4f46e5','Dream journal','Dream journal'],
    ['exfiles','Ex Files','Ex Files','fa-heart-crack','#be123c','Files on your exes','Files on your exes'],
    ['closet','Closet','Closet','fa-shirt','#db2777','Closet','Your wardrobe'],
    ...MORE.map(([id,name,icon,color,,desc])=>[id,name,name,icon,color,desc,desc]),
    ['scratch','Scratch-Offs','Scratch-Offs','fa-ticket','#ca8a04','Lottery tickets','Scratch lottery tickets'],
    ['appearance','Appearance','Appearance','fa-palette','#8d9acb','Themes and wallpapers','Themes and wallpapers'],
    ['settings','Settings','Settings','fa-gear','#89909c','Phone settings','Phone settings',true],
    ['appstore','App Store','App Store','fa-store','#559ce6','Your phone\'s apps','Apps for your phone',true],
].map(([id,name,en,icon,color,description,descriptionEn,essential=false])=>({id,name,en,icon,color,description,descriptionEn,essential}));
// Dom Dungeon Phone leaves these apps out.
export const GONE = new Set(['phone', 'chans', 'discord', 'twitch', 'casino', 'maps', 'music', 'weather', 'health', 'cash', 'bets', 'tod', 'voicemail', 'cryptids']);
for (let i = PHONE_APPS.length - 1; i >= 0; i--) if (GONE.has(PHONE_APPS[i].id)) PHONE_APPS.splice(i, 1);
// Combined apps (Shop, Vanity, Crystal Ball, Their Phone): the apps inside leave the home screen and App Store.
export const HUBS = activeHubs(PHONE_APPS.map((app) => app.id));
for (const hub of HUBS) {
    hub.labels = {};
    for (const app of PHONE_APPS) if (hub.members.includes(app.id)) { app.hubMember = hub.id; hub.labels[app.id] = app.id === 'recurring' ? 'Recurring' : app.en === hub.name && hub.id === 'shophub' ? 'Shopping' : app.en === 'Stocks & Crypto' ? app.en : app.en.replace(/^Dream Journal$/, 'Dreams'); }
    hub.description = hub.members.map((m) => hub.labels[m]).filter((x) => x !== 'Recurring').join(', ').replace(/, ([^,]*)$/, ' and $1');
    PHONE_APPS.splice(PHONE_APPS.findIndex((app) => app.id === 'appearance'), 0, { id: hub.id, name: hub.name, en: hub.name, icon: hub.icon, color: hub.color, description: hub.description, descriptionEn: hub.description, essential: false, hub });
}

const screens = {
    thread:'list',add:'contacts',twthread:'tw',igdms:'ig',igdm:'ig',igactivity:'ig',igview:'ig',ignew:'ig',ignewstory:'ig',igstory:'ig',
    socialhub:'events',storyevent:'events',storyresult:'events',socialjournal:'events',ofview:'of',ofnew:'of',
    banktx:'bank',bankloan:'bank',bankmortgage:'bank',bankrec:'bank',shopcat:'shop',shoporders:'shop',ordchat:'shop',
    chan:'chans',chanpost:'chans',anonnew:'chans',tinprofile:'tinder',tinmatches:'tinder',tinme:'tinder',dchannel:'discord',stream:'twitch',mystream:'twitch',
};
export function phoneAppId(value){return screens[value]||value;}
export function phoneAppInstalled(settings,id){
    id=phoneAppId(id);
    if(GONE.has(id))return false;
    const app=PHONE_APPS.find(item=>item.id===id);
    if(app?.hubMember)return phoneAppInstalled(settings,app.hubMember);
    return !app||app.essential||settings.removedPhoneApps?.[id]!==true;
}
export function phoneTagApp(kind){
    return ({sms:'list',out:'list',contact:'contacts',call:'phone',tweet:'tw',insta:'ig',igdm:'ig',igact:'ig',ignotify:'ig',igstory:'ig',
        chan:'chans',anon:'chans',anonbust:'chans',plan:'calendar',bank:'bank',
        vm:'voicemail',burner:'burner',cash:'cash',ex:'exfiles',cryptid:'cryptids',wx:'weather',loc:'findmy',delivery:'stores',gig:'gigs',health:'health',song:'music',stock:'stocks',pet:'pet',nf:'netflix',ob:'obgyn',snap:'snap',door:'door',couple:'couple',wed:'wedding'})[kind.toLowerCase()]||null;
}
export function phonePlatformApp(platform){return ({twitter:'tw',instagram:'ig',onlyfans:'of',channel:'chans',channels:'chans',phone:'events',web:'browser',map:'maps'})[platform]||phoneAppId(platform);}
