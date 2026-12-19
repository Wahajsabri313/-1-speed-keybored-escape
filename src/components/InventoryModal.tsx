import React, { useState } from 'react';
import {
  AURAS_CATALOG,
  formatNumber,
  getItemEffectiveBoostPct,
  ITEMS_CATALOG,
  MAX_EQUIPPED_ITEMS,
  TRAILS_CATALOG,
  TREADMILL_SKINS,
  WINS_SHOP_ITEMS,
} from '../game/catalog';
import type { PlayerSaveData, TreadmillSkinId } from '../game/types';

interface InventoryModalProps {
  save: PlayerSaveData;
  onEquipTrail: (trailId: string | null) => void;
  onBuyTrailCatalog: (trailId: string, currency: 'wins' | 'gems') => void;
  onBuyAura: (auraId: string, currency: 'wins' | 'gems') => void;
  onEquipAura: (auraId: string | null) => void;
  onToggleEquipItem: (uid: string) => void;
  onEquipBestItems: () => void;
  onUnequipAllItems: () => void;
  onMergeItems: (uids: string[]) => void;
  onBuyTreadmillSkin: (skinId: TreadmillSkinId) => void;
  onEquipTreadmillSkin: (skinId: TreadmillSkinId) => void;
}

const TIER_LABELS: Record<number, { label: string; cls: string }> = {
  1: { label: 'Base', cls: 'bg-slate-700 text-slate-200' },
  2: { label: 'Silver', cls: 'bg-sky-400/20 text-sky-300 border border-sky-400/50' },
  3: { label: 'Gold', cls: 'bg-amber-400/20 text-amber-300 border border-amber-400/60' },
  4: { label: 'Diamond', cls: 'bg-cyan-400/25 text-cyan-200 border border-cyan-300' },
  5: { label: 'Omega', cls: 'bg-fuchsia-500/30 text-fuchsia-200 border border-fuchsia-400' },
};

const RARITY_BORDER: Record<string, string> = {
  Common: 'border-slate-700',
  Rare: 'border-sky-400/70',
  Epic: 'border-purple-400/80',
  Legendary: 'border-amber-400',
  Mythic: 'border-pink-400',
};

export const InventoryModal: React.FC<InventoryModalProps> = ({
  save,
  onEquipTrail,
  onBuyTrailCatalog,
  onBuyAura,
  onEquipAura,
  onToggleEquipItem,
  onEquipBestItems,
  onUnequipAllItems,
  onMergeItems,
  onBuyTreadmillSkin,
  onEquipTreadmillSkin,
}) => {
  const [tab, setTab] = useState<'items' | 'merge' | 'auras' | 'trails' | 'skins'>('items');
  const [mergeSelectedUids, setMergeSelectedUids] = useState<string[]>([]);

  const equippedItemsCount = (save.ownedItems ?? []).filter((i) => i.equipped).length;
  const totalItemBoost = (save.ownedItems ?? [])
    .filter((i) => i.equipped)
    .reduce((acc, i) => acc + getItemEffectiveBoostPct(i.itemId, i.tier), 0);

  const sortedItems = [...(save.ownedItems ?? [])].sort((a, b) => {
    if (a.equipped !== b.equipped) return a.equipped ? -1 : 1;
    return getItemEffectiveBoostPct(b.itemId, b.tier) - getItemEffectiveBoostPct(a.itemId, a.tier);
  });

  // Find eligible 5-item merge groups by (itemId, tier)
  const groupCounts = new Map<string, string[]>();
  for (const owned of save.ownedItems ?? []) {
    if (owned.tier >= 5) continue;
    const key = `${owned.itemId}__${owned.tier}`;
    const arr = groupCounts.get(key) ?? [];
    arr.push(owned.uid);
    groupCounts.set(key, arr);
  }
  const mergeableGroups = Array.from(groupCounts.entries()).filter(([, uids]) => uids.length >= 5);

  const selectedRefItem =
    mergeSelectedUids.length > 0
      ? (save.ownedItems ?? []).find((i) => i.uid === mergeSelectedUids[0])
      : null;

  const toggleMergeUid = (uid: string) => {
    const owned = (save.ownedItems ?? []).find((i) => i.uid === uid);
    if (!owned || owned.tier >= 5) return;
    setMergeSelectedUids((prev) => {
      if (prev.includes(uid)) {
        return prev.filter((id) => id !== uid);
      }
      if (prev.length >= 5) return prev;
      if (selectedRefItem && (selectedRefItem.itemId !== owned.itemId || selectedRefItem.tier !== owned.tier)) {
        return [uid];
      }
      return [...prev, uid];
    });
  };

  const handleConfirmMerge = () => {
    if (mergeSelectedUids.length !== 5) return;
    onMergeItems(mergeSelectedUids);
    setMergeSelectedUids([]);
  };

  const winsShopCosmetics = WINS_SHOP_ITEMS.filter(
    (item) => item.category === 'trail' && (save.winsShopLevels[item.id] ?? 0) > 0,
  );

  return (
    <div className="space-y-3.5">
      {/* Sub-navigation Tabs */}
      <div className="grid grid-cols-5 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900 p-1">
        {(
          [
            ['items', '🎒 Items'],
            ['merge', '✨ Merge'],
            ['auras', '🌀 Auras'],
            ['trails', '🌈 Trails'],
            ['skins', '🏃 Skins'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`cursor-pointer rounded-xl py-2 text-[11px] font-black whitespace-nowrap transition-colors ${
              tab === id ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ITEMS TAB */}
      {tab === 'items' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cyan-400/40 bg-slate-900/90 px-3.5 py-2.5">
            <div>
              <div className="text-[10px] font-black tracking-wider text-slate-400 uppercase">
                Equipped Items ({equippedItemsCount}/{MAX_EQUIPPED_ITEMS})
              </div>
              <div className="font-num text-sm font-black text-emerald-300">
                +{formatNumber(totalItemBoost)}% Bonus Speed
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onEquipBestItems}
                className="cursor-pointer rounded-xl bg-emerald-400 px-3 py-1.5 text-[11px] font-black text-slate-950 hover:bg-emerald-300"
              >
                Equip Best
              </button>
              <button
                type="button"
                onClick={onUnequipAllItems}
                className="cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-[11px] font-black text-slate-200 hover:bg-slate-700"
              >
                Unequip All
              </button>
            </div>
          </div>

          {sortedItems.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-center text-xs text-slate-400">
              No gear items yet! Visit the <b>Items Shop</b> to buy speed gear and stack up to 10 items!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {sortedItems.map((owned) => {
                const def = ITEMS_CATALOG.find((i) => i.id === owned.itemId);
                if (!def) return null;
                const boost = getItemEffectiveBoostPct(owned.itemId, owned.tier);
                const tierInfo = TIER_LABELS[owned.tier] ?? TIER_LABELS[1];
                return (
                  <div
                    key={owned.uid}
                    className={`flex items-center justify-between gap-2 rounded-2xl border p-2.5 ${
                      owned.equipped
                        ? 'border-cyan-400 bg-cyan-950/35'
                        : `${RARITY_BORDER[def.rarity] ?? 'border-slate-700'} bg-slate-900/85`
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-xl">
                        {def.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-black text-white">{def.name}</span>
                          <span className={`rounded px-1.5 py-0.2 text-[9px] font-black ${tierInfo.cls}`}>
                            {tierInfo.label}
                          </span>
                        </div>
                        <div className="font-num text-[11px] font-extrabold text-emerald-300">
                          +{formatNumber(boost)}% Speed · {def.rarity}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleEquipItem(owned.uid)}
                      className={`shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-black ${
                        owned.equipped
                          ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      {owned.equipped ? 'Unequip' : 'Equip'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MERGE 5 -> 1 TAB */}
      {tab === 'merge' && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-fuchsia-400/50 bg-slate-900/90 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-black text-fuchsia-300 uppercase">
                  ✨ 5-Into-1 Item Forge
                </div>
                <div className="text-[11px] text-slate-300">
                  Combine <b>5 identical items</b> of the same tier into 1 upgraded tier (+2.2x boost)!
                </div>
              </div>
              <div className="font-num rounded-xl bg-slate-950 px-3 py-1.5 text-xs font-black text-white">
                {mergeSelectedUids.length} / 5 Selected
              </div>
            </div>

            {/* 5 Merge Slots */}
            <div className="mt-3 grid grid-cols-5 gap-2">
              {[0, 1, 2, 3, 4].map((slotIdx) => {
                const uid = mergeSelectedUids[slotIdx];
                const owned = uid ? (save.ownedItems ?? []).find((i) => i.uid === uid) : null;
                const def = owned ? ITEMS_CATALOG.find((i) => i.id === owned.itemId) : null;
                return (
                  <button
                    key={slotIdx}
                    type="button"
                    onClick={() => uid && toggleMergeUid(uid)}
                    className={`flex h-14 cursor-pointer flex-col items-center justify-center rounded-xl border-2 text-xs font-black ${
                      def
                        ? 'border-fuchsia-400 bg-fuchsia-950/40 text-white'
                        : 'border-dashed border-slate-700 bg-slate-950/60 text-slate-600'
                    }`}
                  >
                    {def ? (
                      <>
                        <span className="text-lg leading-none">{def.icon}</span>
                        <span className="mt-0.5 text-[9px] text-fuchsia-200">T{owned?.tier}</span>
                      </>
                    ) : (
                      <span>{slotIdx + 1}/5</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={mergeSelectedUids.length !== 5}
                onClick={handleConfirmMerge}
                className={`flex-1 rounded-xl py-2.5 text-xs font-black transition-transform active:scale-95 ${
                  mergeSelectedUids.length === 5
                    ? 'cursor-pointer bg-gradient-to-r from-fuchsia-400 to-amber-300 text-slate-950'
                    : 'cursor-not-allowed bg-slate-800 text-slate-500'
                }`}
              >
                MERGE 5 ITEMS → 1 UPGRADED TIER
              </button>
              {mergeSelectedUids.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMergeSelectedUids([])}
                  className="cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-black text-slate-300"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Quick-Select Mergeable Batches */}
          {mergeableGroups.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-black tracking-wider text-emerald-300 uppercase">
                Ready to Merge Instantly (5+ Owned)
              </div>
              <div className="flex flex-wrap gap-2">
                {mergeableGroups.map(([key, uids]) => {
                  const [itemId, tierStr] = key.split('__');
                  const def = ITEMS_CATALOG.find((i) => i.id === itemId);
                  if (!def) return null;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setMergeSelectedUids(uids.slice(0, 5))}
                      className="cursor-pointer rounded-xl border border-emerald-400/60 bg-emerald-950/50 px-3 py-1.5 text-xs font-black text-emerald-200 hover:bg-emerald-900/60"
                    >
                      {def.icon} Auto-Select 5× {def.name} (T{tierStr})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Select Individual Matching Items */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(save.ownedItems ?? [])
              .filter((o) => o.tier < 5)
              .map((owned) => {
                const def = ITEMS_CATALOG.find((i) => i.id === owned.itemId);
                if (!def) return null;
                const isSelected = mergeSelectedUids.includes(owned.uid);
                const matchesFilter =
                  !selectedRefItem ||
                  (selectedRefItem.itemId === owned.itemId && selectedRefItem.tier === owned.tier);
                return (
                  <button
                    key={owned.uid}
                    type="button"
                    onClick={() => toggleMergeUid(owned.uid)}
                    className={`flex cursor-pointer items-center justify-between rounded-2xl border p-2.5 text-left transition-colors ${
                      isSelected
                        ? 'border-fuchsia-400 bg-fuchsia-950/40'
                        : matchesFilter
                          ? 'border-slate-700 bg-slate-900/85 hover:border-cyan-400/60'
                          : 'border-slate-800 bg-slate-900/40 opacity-55'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{def.icon}</span>
                      <div>
                        <div className="text-xs font-black text-white">
                          {def.name} · T{owned.tier}
                        </div>
                        <div className="font-num text-[10px] font-bold text-emerald-300">
                          +{formatNumber(getItemEffectiveBoostPct(owned.itemId, owned.tier))}%
                        </div>
                      </div>
                    </div>
                    <span className="rounded-lg bg-slate-800 px-2 py-1 text-[10px] font-black text-slate-200">
                      {isSelected ? 'SELECTED ✓' : 'SELECT'}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* AURAS TAB */}
      {tab === 'auras' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {AURAS_CATALOG.map((aura) => {
            const unlocked = (save.unlockedAuras ?? []).includes(aura.id);
            const equipped = save.equippedAuraId === aura.id;
            return (
              <div
                key={aura.id}
                className={`flex flex-col justify-between rounded-2xl border p-3 ${
                  equipped ? 'border-cyan-400 bg-cyan-950/30' : 'border-slate-800 bg-slate-900/90'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="h-4 w-4 rounded-full border border-white/50"
                      style={{ backgroundColor: aura.color }}
                    />
                    <span className="text-sm font-black text-white">{aura.name}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{aura.description}</p>
                </div>
                <div className="mt-3 flex gap-1.5">
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onEquipAura(equipped ? null : aura.id)}
                      className={`w-full cursor-pointer rounded-xl py-2 text-xs font-black ${
                        equipped ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-white hover:bg-slate-700'
                      }`}
                    >
                      {equipped ? 'EQUIPPED (UNEQUIP)' : 'EQUIP AURA'}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={save.wins < aura.winCost}
                        onClick={() => onBuyAura(aura.id, 'wins')}
                        className={`font-num flex-1 rounded-xl py-2 text-[11px] font-black ${
                          save.wins >= aura.winCost
                            ? 'cursor-pointer bg-amber-400 text-slate-950 hover:bg-amber-300'
                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                        }`}
                      >
                        {formatNumber(aura.winCost)} 🏆
                      </button>
                      <button
                        type="button"
                        disabled={save.gems < aura.gemCost}
                        onClick={() => onBuyAura(aura.id, 'gems')}
                        className={`font-num flex-1 rounded-xl py-2 text-[11px] font-black ${
                          save.gems >= aura.gemCost
                            ? 'cursor-pointer bg-pink-400 text-slate-950 hover:bg-pink-300'
                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                        }`}
                      >
                        {formatNumber(aura.gemCost)} 💎
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TRAILS TAB */}
      {tab === 'trails' && (
        <div className="space-y-2.5">
          {winsShopCosmetics.length > 0 && (
            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-800 bg-slate-900/70 p-2.5">
              {winsShopCosmetics.map((item) => {
                const eq = save.equippedTrailId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onEquipTrail(eq ? null : item.id)}
                    className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-black ${
                      eq ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {item.name} {eq ? '✓' : ''}
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {TRAILS_CATALOG.map((trail) => {
              const unlocked = (save.unlockedTrails ?? []).includes(trail.id);
              const equipped = save.equippedTrailId === trail.id;
              return (
                <div
                  key={trail.id}
                  className={`flex flex-col justify-between rounded-2xl border p-3 ${
                    equipped ? 'border-cyan-400 bg-cyan-950/30' : 'border-slate-800 bg-slate-900/90'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/60"
                        style={{
                          background: trail.rainbow
                            ? 'linear-gradient(90deg,#f43f5e,#facc15,#22c55e,#38bdf8,#a855f7)'
                            : trail.color,
                        }}
                      />
                      <span className="text-sm font-black text-white">{trail.name}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{trail.description}</p>
                  </div>
                  <div className="mt-2.5 flex gap-1.5">
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => onEquipTrail(equipped ? null : trail.id)}
                        className={`w-full cursor-pointer rounded-xl py-1.5 text-xs font-black ${
                          equipped ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-white hover:bg-slate-700'
                        }`}
                      >
                        {equipped ? 'EQUIPPED' : 'EQUIP'}
                      </button>
                    ) : (
                      <>
                        {trail.winCost > 0 && (
                          <button
                            type="button"
                            disabled={save.wins < trail.winCost}
                            onClick={() => onBuyTrailCatalog(trail.id, 'wins')}
                            className={`font-num flex-1 rounded-xl py-1.5 text-[11px] font-black ${
                              save.wins >= trail.winCost
                                ? 'cursor-pointer bg-amber-400 text-slate-950 hover:bg-amber-300'
                                : 'cursor-not-allowed bg-slate-800 text-slate-500'
                            }`}
                          >
                            {formatNumber(trail.winCost)} 🏆
                          </button>
                        )}
                        {trail.gemCost > 0 && (
                          <button
                            type="button"
                            disabled={save.gems < trail.gemCost}
                            onClick={() => onBuyTrailCatalog(trail.id, 'gems')}
                            className={`font-num flex-1 rounded-xl py-1.5 text-[11px] font-black ${
                              save.gems >= trail.gemCost
                                ? 'cursor-pointer bg-pink-400 text-slate-950 hover:bg-pink-300'
                                : 'cursor-not-allowed bg-slate-800 text-slate-500'
                            }`}
                          >
                            {formatNumber(trail.gemCost)} 💎
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TREADMILL SKINS TAB */}
      {tab === 'skins' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {TREADMILL_SKINS.map((skin) => {
            const unlocked = (save.unlockedTreadmillSkins ?? ['default']).includes(skin.id);
            const equipped = (save.equippedTreadmillSkin ?? 'default') === skin.id;
            return (
              <div
                key={skin.id}
                className={`flex flex-col justify-between rounded-2xl border p-3.5 ${
                  equipped ? 'border-cyan-400 bg-cyan-950/35' : 'border-slate-800 bg-slate-900/90'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="h-4 w-4 rounded border border-white/60"
                      style={{ backgroundColor: skin.accentColor }}
                    />
                    <span className="text-sm font-black text-white">{skin.name}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{skin.description}</p>
                </div>
                <div className="mt-3">
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onEquipTreadmillSkin(skin.id)}
                      className={`w-full cursor-pointer rounded-xl py-2 text-xs font-black ${
                        equipped ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-white hover:bg-slate-700'
                      }`}
                    >
                      {equipped ? 'ACTIVE TREADMILL SKIN' : 'EQUIP SKIN'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={save.gems < skin.gemCost}
                      onClick={() => onBuyTreadmillSkin(skin.id)}
                      className={`font-num w-full rounded-xl py-2 text-xs font-black ${
                        save.gems >= skin.gemCost
                          ? 'cursor-pointer bg-pink-400 text-slate-950 hover:bg-pink-300'
                          : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      UNLOCK · {formatNumber(skin.gemCost)} 💎
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
