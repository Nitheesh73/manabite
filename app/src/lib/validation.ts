import { z } from 'zod';

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(''));
const optionalUrl = z.string().trim().max(500).refine((v) => !v || /^https?:\/\/\S+$/i.test(v), 'Enter a full link starting with https://').optional();

export const restaurantSchema = z.object({
  name: z.string().trim().min(1, 'Restaurant name is required').max(120),
  branch_name: optionalText(120),
  city_id: z.string().uuid('Choose a city'),
  country_code: z.string().length(2),
  neighborhood: optionalText(120),
  address_line: optionalText(300),
  postal_code: z.string().trim().max(16).regex(/^[A-Za-z0-9 -]*$/, 'Invalid postal code').optional(),
  phone: z.string().trim().max(32).regex(/^[+\d ()-.]*$/, 'Invalid phone number').optional(),
  website: optionalUrl,
  maps_url: optionalUrl,
  price_level: z.number().int().min(1).max(4).nullable().optional(),
  notes: optionalText(2000),
  opening_hours: optionalText(500),
  visited_today: z.boolean().optional(),
  category_ids: z.array(z.string().uuid()).max(12).optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
});
export type RestaurantForm = z.infer<typeof restaurantSchema>;

export const dishSchema = z.object({
  name: z.string().trim().min(1, 'Dish name is required').max(120),
  category_id: z.string().uuid().nullable().optional(),
  price: z.string().trim().max(12).regex(/^\d*(\.\d{0,2})?$/, 'Enter a price like 12.99').optional(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  portion: z.enum(['small', 'regular', 'large', 'family']).nullable().optional(),
  spice_level: z.number().int().min(0).max(5).nullable().optional(),
  notes: optionalText(2000),
  recommended_mods: optionalText(500),
  recommended_by: z.string().uuid().nullable().optional(),
  is_must_try: z.boolean(),
  reminds_of_home: z.boolean(),
});
export type DishForm = z.infer<typeof dishSchema>;

export const usernameSchema = z.string().trim().regex(/^[A-Za-z0-9_.]{3,24}$/, '3–24 letters, numbers, _ or .');
export const inviteCodeSchema = z.string().transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')).pipe(z.string().length(10, 'Invite codes have 10 characters'));
