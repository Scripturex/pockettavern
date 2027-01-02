// The list of extra apps (Mail, Groceries, Owl Post…). No imports, so any file can load it first.
/** D = Destani's Phone, W = Wizarding World, H = Hogwarts. The wizard phones change this line. */
export const PHONE = 'D';

// [id, name, icon, colour, phones, description]
export const MORE = [
    ['mail', 'Mail', 'fa-envelope', '#3f7fd0', 'DWH', 'Your inbox: bills, work, receipts and more'],
    ['pantry', 'Groceries', 'fa-basket-shopping', '#38a35b', 'DW', 'Shopping list and pantry'],
    ['recipes', 'Recipes', 'fa-utensils', '#e0773a', 'DW', 'What to cook from your pantry'],
    ['photos', 'Photos', 'fa-images', '#efa13a', 'DWH', 'Every picture from every app'],
    ['car', 'My Car', 'fa-car', '#5b6672', 'D', 'Fuel, miles, repairs and parking'],
    ['work', 'Work', 'fa-briefcase', '#5465c9', 'D', 'Shifts, work chat and pay'],
    ['trips', 'Trips', 'fa-plane-departure', '#2f9bd9', 'DW', 'Plan and book getaways'],
    ['reserve', 'Reservations', 'fa-champagne-glasses', '#b0476a', 'DW', 'Book a table'],
    ['boards', 'Boards', 'fa-thumbtack', '#d23f57', 'DWH', 'Mood boards'],
    ['forum', 'Forum', 'fa-comments', '#f06a1d', 'DWH', 'Anonymous advice board'],
    ['localnews', 'Local News', 'fa-newspaper', '#4b5563', 'D', 'News from your town'],
    ['family', 'Family', 'fa-children', '#e8838a', 'DW', 'Kids, school runs and milestones'],
    ['wishlist', 'Wishlist', 'fa-gift', '#e0569a', 'DWH', 'Things you’d love to have'],
    ['theirphone', 'Their Phone', 'fa-mobile-screen-button', '#30343b', 'DWH', 'Peek at their phone'],
    ['dungeon', 'Dom Dungeon', 'fa-mask', '#7a1424', 'D', 'The club: contracts, galas, masks and secrets'],
    ['ourlife', 'Our Life', 'fa-heart', '#a8324a', 'D', 'Your dynamic day to day: rules, care, gifts and each other'],
    ['pledges', 'Pledges', 'fa-hand-holding-heart', '#70a2cd', 'D', 'Charity pledges at the club gala'],
    ['schedule', 'Their schedule', 'fa-clock', '#cc8293', 'D', 'Their week, and your contract dates'],
    ['nights', 'Our nights', 'fa-moon', '#ae8acb', 'D', 'Date nights, brunches, ceremonies, chase nights and lessons'],
    ['dungeonwear', 'Dungeon', 'fa-masks-theater', '#7a1424', 'D', 'Gala outfit, masks and dungeon wear'],
    ['glam', 'Glam', 'fa-wand-magic', '#cf5aa9', 'DWH', 'Makeup bag, hairstyles and appointments'],
    ['recurring', 'Recurring', 'fa-repeat', '#e0569a', 'DWH', 'Deliveries that come on a schedule'],
    ['invites', 'Invites', 'fa-envelope-open-text', '#b0803e', 'DW', 'Invitations to accept or decline'],
    ['homes', 'House Hunt', 'fa-house', '#4f9a62', 'DW', 'Homes to rent or buy'],
    ['owlpost', 'Owl Post', 'fa-feather', '#8a6a3b', 'WH', 'Letters by owl'],
    ['prophet', 'Daily Prophet', 'fa-newspaper', '#3b3b3b', 'WH', 'The wizarding paper'],
    ['castlemap', 'Castle Map', 'fa-map', '#9c7743', 'H', 'Where everyone is in the castle'],
    ['howlers', 'Howlers', 'fa-envelope-open-text', '#b8322a', 'WH', 'Screaming letters'],
    ['gear', 'Wand & Broom', 'fa-wand-sparkles', '#6b4f2a', 'WH', 'Stats, condition and repair shops'],
    ['revision', 'Revision', 'fa-graduation-cap', '#4c6ef5', 'H', 'Flashcards, quizzes and a study plan'],
].filter((a) => a[4].includes(PHONE));
export const MORE_APPS = MORE.map((a) => a[0]);
