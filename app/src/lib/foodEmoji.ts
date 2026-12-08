/**
 * Picks a food emoji that matches a dish (or a place's name), for cards without a photo.
 * First matching rule wins, so more specific words come before general ones.
 */
const RULES: [RegExp, string][] = [
  [/dosa|uttapam|pesarattu|crepe/, '🫓'],
  [/salad|chaat|bhel|pani puri|panipuri|golgappa|sev puri|dahi puri/, '🥗'],
  [/biryani|biriyani|pulao|pulav|fried rice|pongal|khichdi|bisi bele/, '🍛'],
  [/curry|korma|masala|kurma|dal\b|daal|sambar|rasam|paneer|butter chicken|tikka masala|gongura|pulusu|haleem|nihari|vindaloo|chole|rajma/, '🍛'],
  [/momo|dumpling|gyoza|dim sum|\bbao\b/, '🥟'],
  [/noodle|ramen|\bpho\b|hakka|chow mein|lo mein|udon|maggi|pad thai/, '🍜'],
  [/idli|idly|vada|wada|punugulu|bonda|bajji|pakoda|pakora|samosa|kachori|falafel/, '🧆'],
  [/naan|roti|chapati|paratha|parotta|kulcha|puri|poori|bhatura|pita|flatbread/, '🫓'],
  [/kebab|kabab|tikka|tandoor|seekh|shawarma|gyro|chicken 65|lollipop|wings|fried chicken|chicken fry|drumstick/, '🍗'],
  [/pizza/, '🍕'],
  [/mexican|tex-mex|taqueria/, '🌮'],
  [/chinese|\bwok\b/, '🥡'],
  [/grill|bbq/, '🍗'],
  [/burger/, '🍔'],
  [/sandwich|sub\b|wrap|frankie|kathi|roll/, '🥪'],
  [/taco|burrito|quesadilla|nacho/, '🌮'],
  [/sushi|sashimi|\bmaki\b/, '🍣'],
  [/pasta|spaghetti|lasagna|\bmac\b/, '🍝'],
  [/fries|chips/, '🍟'],
  [/hot dog/, '🌭'],
  [/steak|ribs|bbq|barbecue|brisket|mutton fry|lamb/, '🥩'],
  [/fish|prawn|shrimp|crab|lobster|seafood|apollo|royyala|chepala/, '🍤'],
  [/egg|omelet|omelette|bhurji/, '🍳'],
  [/soup|shorba/, '🥣'],
  [/rice|curd rice|lemon rice|pulihora|tamarind rice|meals|thali/, '🍚'],
  [/\bchai\b|\btea\b/, '🍵'],
  [/coffee|latte|cappuccino|espresso|filter kaapi|kaapi/, '☕'],
  [/lassi|shake|smoothie|juice|soda|falooda|boba|bubble tea/, '🥤'],
  [/ice cream|kulfi|gelato|sundae/, '🍨'],
  [/cake|pastry|brownie|cupcake/, '🍰'],
  [/donut|doughnut/, '🍩'],
  [/cookie|biscuit/, '🍪'],
  [/jalebi|gulab|jamun|laddu|ladoo|halwa|kheer|payasam|rasmalai|rasgulla|barfi|mysore pak|sweet|mithai|dessert|double ka meetha|qubani/, '🍮'],
  [/bread|toast|bun\b|croissant|bakery/, '🥐'],
  [/chicken/, '🍗'],
  [/mutton|goat|keema/, '🍖'],
];

export function foodEmoji(name: string | null | undefined): string | null {
  const s = (name ?? '').toLowerCase();
  if (!s.trim()) return null;
  for (const [re, emoji] of RULES) if (re.test(s)) return emoji;
  return null;
}
