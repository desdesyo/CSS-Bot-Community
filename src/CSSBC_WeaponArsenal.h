#pragma once
#include <cstdint>
#include <cstddef>
namespace cssbc {
enum class ArsenalWeapon : uint8_t {
 FiveSeven, Beretta92, UMP45, MP7, G36C, FamasG2, BenelliM3, SPAS12,
 SteyrScout, BarrettM82, RPK, Tanto, Kukri, Karambit, Butterfly, Count
};
enum class ArsenalRole : uint8_t { Entry, Support, Sniper, CloseQuarters, Economy, General };
enum class WeaponFamily : uint8_t { Sidearm, SMG, Rifle, Shotgun, Precision, Support, Melee };
struct WeaponSpec {
 ArsenalWeapon id; const char* name; WeaponFamily family; int price, damage, rpm, magazine;
 float reloadSeconds, effectiveRangeM, mobility, accuracy, armorEffectiveness;
 ArsenalRole preferredRole; bool enabledByDefault;
};
const WeaponSpec* GetWeaponSpec(ArsenalWeapon id);
const WeaponSpec* FindWeaponSpec(const char* name);
constexpr size_t ArsenalSize(){return static_cast<size_t>(ArsenalWeapon::Count);}
struct WeaponChoiceContext {
 ArsenalRole role=ArsenalRole::General;
 float distanceM=15.f;
 int money=0, reserveAmmo=90;
 bool currentlyExposed=false, hasObjective=false;
};
struct WeaponChoice { ArsenalWeapon weapon=ArsenalWeapon::FiveSeven; float score=0.f; bool valid=false; };
WeaponChoice ChooseArsenalWeapon(const WeaponChoiceContext& context);
}
