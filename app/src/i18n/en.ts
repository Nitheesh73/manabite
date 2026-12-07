export const en = {
  tabs: { home: 'Home', explore: 'Explore', add: 'Add', chat: 'Chat', profile: 'Profile' },
  greeting: {
    morning: 'Good morning, {{name}}',
    afternoon: 'Good afternoon, {{name}}',
    evening: 'Good evening, {{name}}',
    playful: ["What's cooking today?", 'Biryani or something new?', 'Your friends have good taste.', 'Hungry yet?'],
  },
  home: {
    search: 'Search restaurants, dishes, cities…',
    recentlyAdded: 'Recently added',
    topDishes: 'Highest-rated dishes',
    friendsPicks: "Friends' recent recommendations",
    mostLoved: 'Most loved restaurants',
    wishlist: 'Your wishlist',
    surprise: 'Surprise me',
    surpriseHint: 'Pick a random saved dish worth trying',
    activity: 'Group activity',
    seeAll: 'See all',
  },
  common: {
    save: 'Save', cancel: 'Cancel', delete: 'Delete', edit: 'Edit', retry: 'Try again', done: 'Done', next: 'Next',
    loading: 'Loading…', offline: "You're offline. Showing saved data.", ratings_one: '{{count}} rating',
    ratings_other: '{{count}} ratings', noRatings: 'No ratings yet', report: 'Report', block: 'Block', share: 'Share',
    directions: 'Directions', call: 'Call', website: 'Website', you: 'You',
  },
  empty: {
    restaurants: 'No restaurants here yet. Add the first one your friends should know about.',
    dishes: 'No dishes yet. What did you order?',
    search: "No matches. Try a dish name, a city, or a friend's name.",
    chat: 'Say hi to the group! 👋',
  },
  add: {
    title: 'Save a place', restaurant: 'Restaurant', dish: 'Dish', pasteLink: 'Paste a maps link',
    duplicate: 'Looks like this may already be saved', branchHint: 'Different location? Save it as a separate branch.',
    firstPlace: 'First Bite! Your first restaurant is saved.',
  },
  restaurant: {
    whatToOrder: 'What should I order here?', topRated: 'Top rated', friendsFavorites: "Friends' favorite orders",
    skip: 'Maybe skip', lastTime: 'Last time we were here…', groupAverage: 'Group average', yourRating: 'Your rating',
    rateRestaurant: 'Rate this restaurant', addDish: 'Add a dish',
  },
  playful: {
    emTindam: 'Em Tindam?', biryaniTime: 'Biryani Time!', tryThis: 'Ee place try cheyyali!', chalaBagundi: 'Chala Bagundi!',
    paisaVasool: 'Full Paisa Vasool!', malliVeldama: 'Malli veldama?', chaiBreak: 'Chai break?', aakali: 'Aakali vesthunda?',
    adiripoyindi: 'Adiripoyindi!',
  },
};
export type Translation = typeof en;
