// Module 4: Inventory System
// Manages items the player has collected during a run.

import { InventoryItem } from "./types";

// Item definitions
const ITEM_DEFS: Record<string, InventoryItem> = {
  storage_4_key: { id: "storage_4_key", name: "储物间4钥匙", description: "打开管家卧室储物间4的钥匙" },
  mansion_keyring: { id: "mansion_keyring", name: "宅邸钥匙串", description: "可以打开普通上锁房间" },
  li_qing_bedroom_key: { id: "li_qing_bedroom_key", name: "李青卧室钥匙", description: "打开主卧的钥匙" },
  li_ying_bedroom_key: { id: "li_ying_bedroom_key", name: "李颖卧室钥匙", description: "打开李颖卧室的钥匙" },
  knife_cabinet_key: { id: "knife_cabinet_key", name: "刀柜钥匙", description: "打开厨房刀柜" },
  knife: { id: "knife", name: "刀", description: "可以割开封条" },
  zhang_xiaohong_will: { id: "zhang_xiaohong_will", name: "张晓红遗书", description: "剧情证据" },

  odd_canvas_shoes: { id: "odd_canvas_shoes", name: "异色帆布鞋", description: "原型胜利目标物品" },
  coffee: { id: "coffee", name: "咖啡", description: "使用后冷静值+2.5" },
  toilet_paper: { id: "toilet_paper", name: "卫生纸", description: "卫生间2的卫生纸，拿走后管家起夜会被困更久" },

  battery_1: { id: "battery_1", name: "电池", description: "可用于生日礼盒" },
  battery_2: { id: "battery_2", name: "电池", description: "可用于生日礼盒" },
  mansion_map: { id: "mansion_map", name: "宅邸地图", description: "标注了大部分房间，保安卧室和小房间未收录" },


};

// Important items that trigger a yellow toast on pickup
export const IMPORTANT_ITEMS = new Set([
  "storage_4_key",
  "mansion_keyring",
  "li_qing_bedroom_key",
  "li_ying_bedroom_key",
  "knife_cabinet_key",
  "knife",
  "odd_canvas_shoes",
  "zhang_xiaohong_will",
  "mansion_map",
]);

export class Inventory {
  private items: Set<string> = new Set();
  private investigated: Set<string> = new Set();

  addItem(itemId: string): void {
    this.items.add(itemId);
  }

  removeItem(itemId: string): void {
    this.items.delete(itemId);
  }

  hasItem(itemId: string): boolean {
    return this.items.has(itemId);
  }

  markInvestigated(interactableId: string): void {
    this.investigated.add(interactableId);
  }

  hasInvestigated(interactableId: string): boolean {
    return this.investigated.has(interactableId);
  }

  clearRunItems(): void {
    this.items.clear();
    this.investigated.clear();
  }

  getItems(): string[] {
    return Array.from(this.items);
  }

  getItemDef(itemId: string): InventoryItem | undefined {
    return ITEM_DEFS[itemId];
  }

  static getItemName(itemId: string): string {
    return ITEM_DEFS[itemId]?.name || itemId;
  }
}