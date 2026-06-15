// Resource preloader: loads all game assets before starting
import { useEffect, useState } from "react";

// All resources to preload
const SPRITE_SHEETS = [
  "/sprites/walkLeft.png",
  "/sprites/walkAhead.png",
  "/sprites/walkBehand.png",
  "/sprites/guardWalkAhead.png",
  "/sprites/guardWalkBack.png",
  "/sprites/guardWalkRight.png",
  "/sprites/guanjiaWalkAhead.png",
  "/sprites/guanjiaWalkBack.png",
  "/sprites/guanjiaWalkRight.png",
  "/sprites/chefWalkAhead.png",
  "/sprites/chefWalkBack.png",
  "/sprites/chefWalkLeft.png",
  "/sprites/liyingSleep.png",
  "/sprites/bed.png",
];

const COURT_CG = [
  "/court_butler.png",
  "/court_chef.png",
  "/court_guard.png",
  "/court_judge.png",
  "/court_liqing.png",
  "/court_liying.png",
  "/court_protagonist.png",
];

const FLOOR_TILES = [
  "/floors/Floor_01.png",
  "/floors/Floor_02.png",
  "/floors/Floor_04.png",
  "/floors/Floor_05.png",
  "/floors/Floor_07.png",
  "/floors/Floor_10.png",
  "/floors/Floor_11.png",
  "/floors/Floor_13.png",
  "/floors/Floor_14.png",
  "/floors/Floor_15.png",
];

const RUG_IMAGES = [
  "/rugs/Rug_00.png",
  "/rugs/Rug_01.png",
  "/rugs/Rug_02.png",
  "/rugs/Rug_03.png",
  "/rugs/Rug_04.png",
  "/rugs/Rug_05.png",
  "/rugs/Rug_06.png",
];

const ITEM_SPRITES = [
  "/assets/items/storage_room_4_key.png",
  "/assets/items/mansion_keyring.png",
  "/assets/items/li_qing_bedroom_key.png",
  "/assets/items/knife_cabinet_key.png",
  "/assets/items/battery.png",
  "/assets/items/coffee.png",
  "/assets/items/toilet_paper.png",
  "/assets/items/mansion_map.png",
  "/assets/items/bracelet.png",
  "/assets/items/rope.png",
  "/assets/items/li_ying_true_diary.png",
  "/assets/items/password_safe.png",
  "/assets/items/knife_cabinet.png",
  "/assets/items/oven.png",
  "/assets/items/birthday_gift_box.png",
  "/assets/items/long_burning_lamp.png",
  "/assets/items/chef_to_butler_note.png",
  "/assets/items/daily_routine_note.png",
  "/assets/items/li_qing_note.png",
  "/assets/items/butler_diary.png",
  "/assets/items/guard_rules.png",
  "/assets/items/li_qing_diary.png",
  "/assets/items/zhang_xiaohong_photo.png",
  "/assets/items/old_clothes.png",
  "/assets/items/photo_wall.png",
  "/assets/items/phone_book.png",
  "/assets/items/family_rules.png",
  "/assets/items/family_photo.png",
  "/assets/items/entrepreneur_group_photo.png",
  "/assets/items/newspaper.png",
  "/assets/items/clock.png",
  "/assets/items/birthday_schedule.png",
  "/assets/items/oven_manual.png",
  "/assets/items/daily_recipe.png",
  "/assets/items/chef_diary_1.png",
  "/assets/items/university_photo.png",
  "/assets/items/unlabeled_medicine.png",
  "/assets/items/li_ying_fake_diary.png",
  "/assets/items/crumpled_paper.png",
  "/assets/items/award_wall.png",
  "/assets/items/shoe_cabinet.png",
  "/assets/items/strange_woman_portrait.png",
  "/assets/items/bookcase.png",
  "/assets/items/wardrobe_1.png",
  "/assets/items/wardrobe_2.png",
  "/assets/items/wardrobe_3.png",
  "/assets/items/knife.png",
  "/assets/items/odd_canvas_shoes.png",
  "/assets/items/seal_tape.png",
  "/assets/items/li_ying_bedroom_key.png",
  "/assets/items/chef_bedroom_key.png",
  "/assets/items/li_ying_true_diary_storage2.png",
  "/assets/items/unknown_diary.png",
  "/assets/items/zhang_xiaohong_will.png",
];

const ALL_RESOURCES = [...SPRITE_SHEETS, ...COURT_CG, ...FLOOR_TILES, ...RUG_IMAGES, ...ITEM_SPRITES];

function loadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve(); // Don't block on missing images
    img.src = src;
  });
}

interface ResourceLoaderProps {
  onComplete: () => void;
}

export default function ResourceLoader({ onComplete }: ResourceLoaderProps) {
  const [progress, setProgress] = useState(0);
  const [total] = useState(ALL_RESOURCES.length);

  useEffect(() => {
    let loaded = 0;
    let cancelled = false;

    const loadAll = async () => {
      // Load in batches of 8 for better performance
      const batchSize = 8;
      for (let i = 0; i < ALL_RESOURCES.length; i += batchSize) {
        if (cancelled) return;
        const batch = ALL_RESOURCES.slice(i, i + batchSize);
        await Promise.all(batch.map(loadImage));
        loaded += batch.length;
        if (!cancelled) {
          setProgress(Math.min(loaded, total));
        }
      }
      if (!cancelled) {
        // Small delay to show 100%
        setTimeout(() => {
          if (!cancelled) onComplete();
        }, 300);
      }
    };

    loadAll();
    return () => { cancelled = true; };
  }, [onComplete, total]);

  const percent = total > 0 ? Math.round((progress / total) * 100) : 0;

  return (
    <div className="fixed inset-0 bg-black flex flex-col items-center justify-center z-[9999]">
      <div className="text-white text-2xl font-bold mb-8">加载资源中...</div>
      <div className="w-64 h-3 bg-gray-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-amber-400 rounded-full transition-all duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="text-gray-400 text-sm mt-3">
        {progress} / {total} ({percent}%)
      </div>
    </div>
  );
}