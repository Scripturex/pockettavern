// Virtual applications share saved data; installation controls access and activity.
export const PHONE_APPS = [
    ['list','Сообщения','Messages','fa-comment-dots','#45b878','SMS, группы и пересылки','SMS, groups and forwards'],
    ['phone','Телефон','Phone','fa-phone','#43b585','Звонки и история вызовов','Calls and call history'],
    ['contacts','Контакты','Contacts','fa-address-book','#7d91aa','Контакты и аватарки','Contacts and avatars'],
    ['tw','X','X','fa-x-twitter','#313a46','Публикации и обсуждения','Posts and conversations'],
    ['ig','Instagram','Instagram','fa-instagram','#d45a95','Лента, сторис и Direct','Feed, stories and Direct'],
    ['chans','Каналы','Channels','fa-paper-plane','#4ba7dc','Подписки и свои каналы','Subscriptions and your channels'],
    ['discord','Discord','Discord','fa-discord','#7775e6','Серверы и общение','Servers and conversations'],
    ['twitch','Twitch','Twitch','fa-twitch','#a167e8','Эфиры и стримы','Live streams'],
    ['tinder','Tinder','Tinder','fa-fire','#ee737e','Знакомства и мэтчи','Dating and matches'],
    ['of','OnlyFans','OnlyFans','fa-heart','#53b5d1','Публикации и подписчики','Posts and subscribers'],
    ['bank','Банк','Bank','fa-wallet','#70a2cd','Счета, переводы и обязательства','Accounts, transfers and payments'],
    ['shop','Amazon','Amazon','fa-bag-shopping','#ce9aab','Покупки и доставка','Shopping and delivery'],
    ['casino','Казино','Casino','fa-dice','#b78bcd','Игры и ставки','Games and bets'],
    ['browser','Safari','Safari','fa-compass','#5eabe0','Поиск, новости и сайты','Search, news and websites'],
    ['maps','Карты','Maps','fa-map-location-dot','#78b991','Места и маршруты','Places and routes'],
    ['notes','Заметки','Notes','fa-note-sticky','#cab76b','Заметки для себя и сюжета','Personal and shared notes'],
    ['calendar','Календарь','Calendar','fa-calendar-days','#cc8293','Планы и события','Plans and events'],
    ['events','Ивенты','Events','gp-event-sparkles','#ae8acb','События и предложения','Story events and offers'],
    ['music','Spotify','Spotify','fa-spotify','#1db954','Плейлисты и музыка','Playlists and music'],
    ['obgyn','OBGYN','OBGYN','fa-person-pregnant','#e86a9a','Цикл, беременность и врач','Cycle, pregnancy and your doctor'],
    ['netflix','Netflix','Netflix','fa-film','#e50914','Сериалы и фильмы','Shows, movies and watch parties'],
    ['food','DoorDash','DoorDash','fa-burger','#ff3008','Доставка еды','Food delivery'],
    ['findmy','Локатор','Find My','fa-location-crosshairs','#34c759','Где твои люди','Where your people are'],
    ['camera','Камера','Camera','fa-camera','#5b5b66','Камера и фото','Camera and photos'],
    ['weather','Погода','Weather','fa-cloud-moon','#3d7bd9','Прогноз и луна','Forecast and moon phase'],
    ['health','Здоровье','Health','fa-heart-pulse','#ff375f','Шаги, сон и настроение','Steps, sleep and mood'],
    ['stores','Stores','Stores','fa-magnifying-glass-location','#f59e0b','Найди любой магазин с доставкой','Search any store that delivers'],
    ['cash','Cash App','Cash App','fa-dollar-sign','#00d64f','Переводы и запросы','Send and request money'],
    ['stocks','Stocks','Stocks & Crypto','fa-chart-line','#111827','Акции и крипта','Stocks and crypto'],
    ['bets','Bets','Sports Betting','fa-football','#16a34a','Ставки на спорт','Sports betting'],
    ['gigs','Gigs','Gig Jobs','fa-briefcase','#0ea5e9','Подработка','Side hustles'],
    ['burner','Burner','Burner Number','fa-user-secret','#374151','Анонимный номер','Anonymous second number'],
    ['snoop','Snoop','Snoop','fa-eye','#7c3aed','Пробей кого угодно','Look anyone up'],
    ['horoscope','Horoscope','Horoscope','fa-moon','#6d28d9','Гороскоп','Daily horoscope'],
    ['tod','Truth or Dare','Truth or Dare','fa-fire-flame-simple','#e11d48','Правда или действие','Play over text'],
    ['pet','Pet','Virtual Pet','fa-paw','#a78bfa','Жуткий питомец','Your spooky pet'],
    ['voicemail','Voicemail','Voicemail','fa-voicemail','#64748b','Голосовая почта','Voicemail'],
    ['cryptids','Cryptid Map','Cryptid Map','fa-ghost','#15803d','Карта криптидов','Local sightings'],
    ['dreams','Dreams','Dream Journal','fa-cloud-moon-rain','#4f46e5','Дневник снов','Dream journal'],
    ['exfiles','Ex Files','Ex Files','fa-heart-crack','#be123c','Досье на бывших','Files on your exes'],
    ['closet','Closet','Closet','fa-shirt','#db2777','Гардероб','Your wardrobe'],
    ['scratch','Scratch-Offs','Scratch-Offs','fa-ticket','#ca8a04','Лотерейные билеты','Scratch lottery tickets'],
    ['appearance','Оформление','Appearance','fa-palette','#8d9acb','Темы и обои','Themes and wallpapers'],
    ['settings','Настройки','Settings','fa-gear','#89909c','Настройки телефона','Phone settings',true],
    ['appstore','App Store','App Store','fa-store','#559ce6','Приложения твоего телефона','Apps for your phone',true],
].map(([id,name,en,icon,color,description,descriptionEn,essential=false])=>({id,name,en,icon,color,description,descriptionEn,essential}));

const screens = {
    thread:'list',add:'contacts',twthread:'tw',igdms:'ig',igdm:'ig',igactivity:'ig',igview:'ig',ignew:'ig',ignewstory:'ig',igstory:'ig',
    socialhub:'events',storyevent:'events',storyresult:'events',socialjournal:'events',ofview:'of',ofnew:'of',
    banktx:'bank',bankloan:'bank',bankmortgage:'bank',bankrec:'bank',shopcat:'shop',shoporders:'shop',ordchat:'shop',
    chan:'chans',chanpost:'chans',anonnew:'chans',tinprofile:'tinder',tinmatches:'tinder',tinme:'tinder',dchannel:'discord',stream:'twitch',mystream:'twitch',
};
export function phoneAppId(value){return screens[value]||value;}
export function phoneAppInstalled(settings,id){
    id=phoneAppId(id);
    const app=PHONE_APPS.find(item=>item.id===id);
    return !app||app.essential||settings.removedPhoneApps?.[id]!==true;
}
export function phoneTagApp(kind){
    return ({sms:'list',out:'list',contact:'contacts',call:'phone',tweet:'tw',insta:'ig',igdm:'ig',igact:'ig',ignotify:'ig',igstory:'ig',
        chan:'chans',anon:'chans',anonbust:'chans',plan:'calendar',bank:'bank',
        vm:'voicemail',burner:'burner',cash:'cash',ex:'exfiles',cryptid:'cryptids',wx:'weather',loc:'findmy',delivery:'stores',gig:'gigs',health:'health',song:'music',stock:'stocks',pet:'pet',nf:'netflix',ob:'obgyn'})[kind.toLowerCase()]||null;
}
export function phonePlatformApp(platform){return ({twitter:'tw',instagram:'ig',onlyfans:'of',channel:'chans',channels:'chans',phone:'events',web:'browser',map:'maps'})[platform]||phoneAppId(platform);}
