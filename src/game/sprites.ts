// Sprite image loader and mapping for interactable items

const SPRITE_MAP: Record<string, string> = {
  // Pickup items
  pickup_storage4_key: "/assets/items/storage_room_4_key.png",
  pickup_mansion_keyring: "/assets/items/mansion_keyring.png",
  pickup_li_qing_key: "/assets/items/li_qing_bedroom_key.png",
  pickup_knife_cabinet_key: "/assets/items/knife_cabinet_key.png",
  pickup_battery_living: "/assets/items/battery.png",
  pickup_battery_south: "/assets/items/battery.png",
  pickup_coffee_kitchen: "/assets/items/coffee.png",
  pickup_coffee_living: "/assets/items/coffee.png",
  pickup_coffee_balcony2: "/assets/items/coffee.png",
  pickup_toilet_paper: "/assets/items/toilet_paper.png",
  pickup_mansion_map: "/assets/items/mansion_map.png",
  investigate_bracelet: "/assets/items/bracelet.png",
  investigate_rope_gloves: "/assets/items/rope.png",
  investigate_true_diary: "/assets/items/li_ying_true_diary.png",

  // Safes
  safe_master: "/assets/items/password_safe.png",
  safe_south_bedroom: "/assets/items/password_safe.png",

  // Interact (special)
  interact_knife_cabinet: "/assets/items/knife_cabinet.png",
  interact_oven: "/assets/items/oven.png",
  interact_birthday_box: "/assets/items/birthday_gift_box.png",
  interact_lamp: "/assets/items/long_burning_lamp.png",

  // Investigation items
  investigate_chef_note: "/assets/items/chef_to_butler_note.png",
  investigate_daily_routine: "/assets/items/daily_routine_note.png",
  investigate_li_qing_note_butler: "/assets/items/li_qing_note.png",
  investigate_butler_diary: "/assets/items/butler_diary.png",
  investigate_guard_rules: "/assets/items/guard_rules.png",
  investigate_li_qing_diary: "/assets/items/li_qing_diary.png",
  investigate_zhang_photo: "/assets/items/zhang_xiaohong_photo.png",
  investigate_chef_note_master: "/assets/items/chef_to_butler_note.png",
  investigate_old_clothes: "/assets/items/old_clothes.png",
  investigate_photo_wall: "/assets/items/photo_wall.png",
  investigate_phone_book: "/assets/items/phone_book.png",
  investigate_family_rules: "/assets/items/family_rules.png",
  investigate_family_photo_outer: "/assets/items/family_photo.png",
  investigate_business_photo: "/assets/items/entrepreneur_group_photo.png",
  investigate_newspaper: "/assets/items/newspaper.png",
  investigate_clock_outer: "/assets/items/clock.png",
  investigate_birthday_note: "/assets/items/birthday_schedule.png",
  investigate_butler_note_dining: "/assets/items/chef_to_butler_note.png",
  investigate_clock_dining: "/assets/items/clock.png",
  investigate_oven_manual: "/assets/items/oven_manual.png",
  investigate_daily_recipe: "/assets/items/daily_recipe.png",
  investigate_chef_diary: "/assets/items/chef_diary_1.png",
  investigate_zhang_diary: "/assets/items/university_photo.png",
  investigate_unlabeled_medicine: "/assets/items/unlabeled_medicine.png",
  investigate_fake_diary: "/assets/items/li_ying_fake_diary.png",
  investigate_trash: "/assets/items/crumpled_paper.png",
  investigate_awards_wall: "/assets/items/award_wall.png",

  investigate_shoe_cabinet: "/assets/items/shoe_cabinet.png",
  investigate_painting: "/assets/items/strange_woman_portrait.png",
  investigate_bookshelf_south: "/assets/items/bookcase.png",

  investigate_clock_south: "/assets/items/clock.png",
  investigate_safe_note: "/assets/items/li_qing_note.png",
  investigate_university_photo: "/assets/items/university_photo.png",

  // Wardrobes (hiding spots)
  wardrobe_master: "/assets/items/wardrobe_1.png",
  wardrobe_south: "/assets/items/wardrobe_2.png",
  wardrobe_liying: "/assets/items/wardrobe_3.png",
};

// Cache loaded images
const imageCache: Map<string, HTMLImageElement> = new Map();
const loadingSet: Set<string> = new Set();

export function getSpriteImage(interactableId: string): HTMLImageElement | null {
  const path = SPRITE_MAP[interactableId];
  if (!path) return null;

  const cached = imageCache.get(path);
  if (cached && cached.complete && cached.naturalWidth > 0) return cached;

  // Start loading if not already
  if (!loadingSet.has(path)) {
    loadingSet.add(path);
    const img = new Image();
    img.src = path;
    img.onload = () => {
      imageCache.set(path, img);
    };
    img.onerror = () => {
      loadingSet.delete(path);
    };
    imageCache.set(path, img);
  }

  return null;
}

export function hasSpriteMapping(interactableId: string): boolean {
  return interactableId in SPRITE_MAP;
}