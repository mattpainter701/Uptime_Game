// Sprint 7: Shop Data — 35 items across 6 categories
import shopItems from '../content/shop/items.json';
import type { ShopItem, ShopCategory } from '../types/game';

export const SHOP_ITEMS = shopItems as ShopItem[];

export const SHOP_CATEGORIES: { id: ShopCategory; label: string; icon: string }[] = [
  { id: 'office-upgrade', label: 'Office Upgrades', icon: '🏢' },
  { id: 'certification', label: 'Certifications', icon: '🎓' },
  { id: 'tool', label: 'Tools', icon: '🔧' },
  { id: 'consumable', label: 'Consumables', icon: '🧪' },
  { id: 'cosmetic', label: 'Cosmetics', icon: '🎨' },
  { id: 'specialty', label: 'Specialty', icon: '⭐' },
];

export function getShopItem(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find(item => item.id === id);
}

export function getItemsByCategory(category: ShopCategory): ShopItem[] {
  return SHOP_ITEMS.filter(item => item.category === category);
}

export function getItemsByLevel(maxLevel: number): ShopItem[] {
  return SHOP_ITEMS.filter(item => item.requiredLevel <= maxLevel);
}
