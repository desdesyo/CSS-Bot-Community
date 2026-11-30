#include "CSSBC_WeaponArsenal.h"
#include <algorithm>
#include <cmath>
#include <cstring>
namespace cssbc {
namespace {
constexpr WeaponSpec kWeapons[] = {
 {ArsenalWeapon::FiveSeven,"Five-seveN",WeaponFamily::Sidearm,750,28,400,20,2.25f,22.f,.96f,.82f,.72f,ArsenalRole::Economy,true},
 {ArsenalWeapon::Beretta92,"Beretta 92",WeaponFamily::Sidearm,650,29,380,15,2.1f,20.f,.98f,.8f,.7f,ArsenalRole::General,true},
 {ArsenalWeapon::UMP45,"UMP45",WeaponFamily::SMG,1200,34,600,25,2.45f,24.f,.92f,.76f,.82f,ArsenalRole::CloseQuarters,true},
 {ArsenalWeapon::MP7,"MP7",WeaponFamily::SMG,1500,25,900,30,2.15f,25.f,1.f,.78f,.68f,ArsenalRole::Entry,true},
 {ArsenalWeapon::G36C,"G36C",WeaponFamily::Rifle,3100,32,750,30,2.35f,48.f,.86f,.88f,.82f,ArsenalRole::Entry,true},
 {ArsenalWeapon::FamasG2,"FAMAS G2",WeaponFamily::Rifle,2250,30,900,25,2.25f,42.f,.9f,.82f,.78f,ArsenalRole::Entry,true},
 {ArsenalWeapon::BenelliM3,"Benelli M3",WeaponFamily::Shotgun,2200,18,75,8,3.1f,12.f,.78f,.66f,.9f,ArsenalRole::CloseQuarters,true},
 {ArsenalWeapon::SPAS12,"SPAS-12",WeaponFamily::Shotgun,2600,17,120,8,3.25f,13.f,.74f,.62f,.88f,ArsenalRole::CloseQuarters,true},
 {ArsenalWeapon::SteyrScout,"Steyr Scout",WeaponFamily::Precision,2750,85,50,10,2.8f,85.f,.88f,.96f,.84f,ArsenalRole::Sniper,true},
 {ArsenalWeapon::BarrettM82,"Barrett M82",WeaponFamily::Precision,5200,105,35,5,4.2f,100.f,.48f,.98f,.92f,ArsenalRole::Sniper,true},
 {ArsenalWeapon::RPK,"RPK",WeaponFamily::Support,3800,33,650,40,3.2f,55.f,.68f,.8f,.86f,ArsenalRole::Support,true},
 {ArsenalWeapon::Tanto,"Tanto",WeaponFamily::Melee,0,42,90,0,.55f,1.6f,1.f,.5f,.5f,ArsenalRole::CloseQuarters,true},
 {ArsenalWeapon::Kukri,"Kukri",WeaponFamily::Melee,0,58,65,0,.8f,1.8f,.78f,.55f,.5f,ArsenalRole::CloseQuarters,true},
 {ArsenalWeapon::Karambit,"Karambit",WeaponFamily::Melee,0,36,105,0,.48f,1.45f,1.f,.48f,.5f,ArsenalRole::CloseQuarters,true},
 {ArsenalWeapon::Butterfly,"Butterfly",WeaponFamily::Melee,0,38,100,0,.52f,1.5f,.98f,.5f,.5f,ArsenalRole::CloseQuarters,true}
};
float Clamp01(float v){return std::clamp(v,0.f,1.f);}
float RoleFit(ArsenalRole requested,ArsenalRole preferred){
 if(requested==ArsenalRole::General)return .72f;
 return requested==preferred?1.f:.55f;
}
}
const WeaponSpec* GetWeaponSpec(ArsenalWeapon id){
 const auto i=static_cast<size_t>(id);return i<ArsenalSize()?&kWeapons[i]:nullptr;
}
const WeaponSpec* FindWeaponSpec(const char* name){
 if(!name||!*name)return nullptr;
 for(const auto& w:kWeapons)if(std::strcmp(name,w.name)==0)return &w;
 return nullptr;
}
WeaponChoice ChooseArsenalWeapon(const WeaponChoiceContext& c){
 WeaponChoice best{};float bestScore=-1.f;
 if(!std::isfinite(c.distanceM)||c.distanceM<0.f)return best;
 for(const auto& w:kWeapons){
  if(!w.enabledByDefault||w.family==WeaponFamily::Melee)continue;
  if(c.money<w.price)continue;
  const float distanceFit=std::exp(-std::fabs(c.distanceM-w.effectiveRangeM*.42f)/std::max(8.f,w.effectiveRangeM*.65f));
  const float role=RoleFit(c.role,w.preferredRole);
  const float ammoFit=w.magazine==0?0.f:Clamp01(static_cast<float>(c.reserveAmmo+w.magazine)/static_cast<float>(w.magazine*3));
  const float exposurePenalty=c.currentlyExposed&&w.reloadSeconds>3.f?.16f:0.f;
  const float objectivePenalty=c.hasObjective&&w.mobility<.7f?.12f:0.f;
  const float score=.38f*distanceFit+.27f*role+.18f*w.accuracy+.12f*ammoFit+.05f*w.mobility-exposurePenalty-objectivePenalty;
  if(score>bestScore){bestScore=score;best={w.id,score,true};}
 }
 return best;
}
}
