import { MORE } from './more-list.js';
import { activeHubs } from './app-hubs.js';
// Virtual applications share saved data; installation controls access and activity.
export const PHONE_APPS = [
    ['list','Сообщения','Messages','fa-comment-dots','#45b878','SMS, группы и пересылки','SMS, groups and forwards'],
    ['phone','Телефон','Phone','fa-phone','#43b585','Звонки и история вызовов','Calls and call history'],
    ['contacts','Контакты','Contacts','fa-address-book','#7d91aa','Контакты и аватарки','Contacts and avatars'],
    ['tw','Twitter','Twitter','fa-x-twitter','#313a46','Публикации и обсуждения','Posts and conversations'],
    ['ig','Instagram','Instagram','fa-instagram','#d45a95','Лента, сторис и Direct','Feed, stories and Direct'],
    ['chans','Каналы','Channels','fa-paper-plane','#4ba7dc','Подписки и свои каналы','Subscriptions and your channels'],
    ['discord','Discord','Discord','fa-discord','#7775e6','Серверы и общение','Servers and conversations'],
    ['twitch','Twitch','Twitch','fa-twitch','#a167e8','Эфиры и стримы','Live streams'],
    ['tinder','Tinder','Tinder','fa-fire','#ee737e','Знакомства и мэтчи','Dating and matches'],
    ['of','OnlyFans','OnlyFans','fa-heart','#53b5d1','Публикации и подписчики','Posts and subscribers'],
    ['bank','Банк','Bank','fa-wallet','#70a2cd','Счета, переводы и обязательства','Accounts, transfers and payments'],
    ['shop','Магазин','Shop','fa-bag-shopping','#ce9aab','Покупки и доставка','Shopping and delivery'],
    ['knockturn','Лютный переулок','Knockturn Alley','fa-skull','#2f3a30','Тёмные лавки','Shady shops: cursed objects and restricted ingredients'],
    ['casino','Казино','Casino','fa-dice','#b78bcd','Игры и ставки','Games and bets'],
    ['browser','Браузер','Browser','fa-compass','#5eabe0','Поиск, новости и сайты','Search, news and websites'],
    ['maps','Карты','Maps','fa-map-location-dot','#78b991','Места и маршруты','Places and routes'],
    ['notes','Заметки','Notes','fa-note-sticky','#cab76b','Заметки для себя и сюжета','Personal and shared notes'],
    ['calendar','Календарь','Calendar','fa-calendar-days','#cc8293','Планы и события','Plans and events'],
    ['events','Ивенты','Events','gp-event-sparkles','#ae8acb','События и предложения','Story events and offers'],
    ['house','Факультет','House','fa-shield-halved','#9c1c22','Очки, турниры и чат факультета','House points, tournaments and house chat'],
    ['spells','Книга заклинаний','Spellbook','fa-wand-magic-sparkles','#6b4fb0','Заклинания из ролевой','Spells from your story, updated live'],
    ['potions','Зелья','Potions','fa-flask','#1d7a55','Рецепты, ингредиенты и варка','Recipes, ingredients and brewing log'],
    ['invites','Приглашения','Invitations','fa-envelope-open-text','#b0803e','Принять или отклонить','Accept or decline invitations'],
    ['timetable','Расписание','Class Schedule','fa-calendar-week','#3d6b8f','Уроки и домашка','Your classes, rooms and homework'],
    ['report','Табель','Report Card','fa-graduation-cap','#6b5a2e','Оценки по предметам','Grades for every subject'],
    ['sorting','Распределение','Sorting Quiz','fa-hat-wizard','#5a3d7a','Какой ты факультет?','Which house are you?'],
    ['clubs','Клубы','Clubs','fa-people-group','#2e6b5a','Клубы и общества','Clubs and societies'],
    ['hogsmeade','Хогсмид','Hogsmeade','fa-signs-post','#7a4a2a','Выходные в деревне','Village weekends and plans'],
    ['dances','Балы','Dances','fa-champagne-glasses','#8a3a6a','Балы, пары и наряды','Balls, dates and outfits'],
    ['letters','Любовные письма','Love Letters','fa-heart','#a3201f','Письма и тайные поклонники','Letters and secret admirers'],
    ['patronus','Патронус','Patronus','fa-paw','#4a7aa8','Патронус','Your Patronus and happiest memory'],
    ['greenhouse','Теплица','Greenhouse','fa-seedling','#3a7a3a','Растения и уход','Your plants and their care'],
    ['divination','Прорицания','Divination','fa-eye','#5a3a7a','Гадания и пророчества','Fortunes and prophecies'],
    ['creatures','Существа','Creatures','fa-dragon','#7a3a2a','Питомцы и бестиарий','Pets and bestiary'],
    ['closet','Гардероб','Closet','fa-shirt','#c0507f','Гардероб','Your wardrobe: outfits, Style me and Fill closet'],
    ...MORE.map(([id,name,icon,color,,desc])=>[id,name,name,icon,color,desc,desc]),
    ['mungos','Святой Мунго','St Mungo\'s','fa-staff-snake','#3f7d6e','Здоровье','Injuries, curses, treatments and appointments'],
    ['floo','Каминная сеть','Floo Network','fa-fire','#3b8c4a','Камины и звонки','Fire-call friends and travel by fireplace'],
    ['portkey','Портключи','Portkey Travel','fa-earth-europe','#2f6f8f','Путешествия','Book Portkeys and trips abroad'],
    ['witchweekly','Ведьмин еженедельник','Witch Weekly','fa-book-open-reader','#b0476e','Журнал','Gossip, fashion, quizzes and advice'],
    ['frogcards','Карточки','Frog Cards','fa-frog','#6a4a2a','Коллекция карточек','Chocolate Frog card collection'],
    ['quidditch','Квиддич','Quidditch','fa-broom','#8a6a1a','Лига, матчи и команда','League, fixtures and your team'],
    ['ministry','Министерство','Ministry','fa-landmark','#3a3a4a','Официальные уведомления','Official notices and warnings'],
    ['appearance','Оформление','Appearance','fa-palette','#8d9acb','Темы и обои','Themes and wallpapers'],
    ['settings','Настройки','Settings','fa-gear','#89909c','Настройки телефона','Phone settings',true],
    ['appstore','App Store','App Store','fa-store','#559ce6','Приложения твоего телефона','Apps for your phone',true],
].map(([id,name,en,icon,color,description,descriptionEn,essential=false])=>({id,name,en,icon,color,description,descriptionEn,essential}));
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
    const app=PHONE_APPS.find(item=>item.id===id);
    if(app?.hubMember)return phoneAppInstalled(settings,app.hubMember);
    return !app||app.essential||settings.removedPhoneApps?.[id]!==true;
}
export function phoneTagApp(kind){
    return ({sms:'list',out:'list',contact:'contacts',call:'phone',tweet:'tw',insta:'ig',igdm:'ig',igact:'ig',ignotify:'ig',igstory:'ig',
        chan:'chans',anon:'chans',anonbust:'chans',plan:'calendar',bank:'bank',
        points:'house',score:'house',housechat:'house',sorted:'house',spell:'spells',potion:'potions',ingredient:'potions',invite:'invites',class:'timetable',homework:'timetable',grade:'report',club:'clubs',hogsmeade:'hogsmeade',dance:'dances',letter:'letters',wand:'wand',patronus:'patronus',animagus:'patronus',plant:'greenhouse',prophecy:'divination',creature:'creatures',frog:'frogcards',frogcard:'frogcards',quidditch:'quidditch',ministry:'ministry',vault:'bank',gossip:'house'})[kind.toLowerCase()]||null;
}
export function phonePlatformApp(platform){return ({twitter:'tw',instagram:'ig',onlyfans:'of',channel:'chans',channels:'chans',phone:'events',web:'browser',map:'maps'})[platform]||phoneAppId(platform);}
