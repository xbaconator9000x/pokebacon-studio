// CI-only exact public C components, never ROMs, private input or app network.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
const root=process.argv[2];assert.ok(root,'Pass a temporary fixture root');
const pins={
 pokefirered:{'pokemon-main.h':'414dc41767295aed38f299e8495c5e2f8d25ddc9','battle_controllers.h':'334485c15be1e7ad2327f96417b7c73be3567c51','battle_controllers.c':'a2662c39a6f66adb48b38d7b5797f8be54a6cc6b','battle_controller_player.c':'d8e1fe71e4e06303476313c15ab371fee1f82139','battle_script_commands.c':'67f90a37044db87091b2174f78fe1e31ad2ef10d','overworld.c':'339014da46ae8543143edc99ab72bf7496203a0d','money.c':'4a9a4f464f9d1771386d6575faeaaad28b1eda3b','evolution.h':'c9b0cf716d6e25cfa054e988115af60f61bd206e','pokemon.h':'21c678744f21693825a0c03bb73efa77a256af8b','species.h':'7446cc1380995ab62deff8359bad813aa2b936e9','items.h':'cfc42256c33bb6b807630deacadad8071a3eeee3','pokemon.c':'66a5c3d233e8b1b85fe5045aeb6667332cd61d4c','item_use.c':'954f4821d469a342865875f4e36cd1abec91409f','wild_encounter.c':'fa358c0280880b741161fb14807beea6779d3060','battle_util.c':'bb66a0144b6144a72e1d9b22321c541e22302f7e','new_game.c':'3768b3ccb98cdad514b858cbc59244f21bedb7b0','field_control_avatar.c':'b1b6465941133b927505be92d189a7c283e4722f','field_poison.c':'d44e32b63d4ee402752735917fb45cd34d09c2fe','field_player_avatar.c':'ef086dda3a6bf2d175861d6a7be1831790208ecb','daycare.c':'efa5a951e7ecca5ba6c22d17ca9dfe86a0284d07','daycare-constants.h':'65ae403a2773415166d6d36d49f6b894caf2cbed','global.h':'77155b09014aa854fcf87260e6ad2969e222da53'},
 pokeemerald:{'flags.h':'74b10cdfbc7372eb0054f4a0964cb515669ea528','event_data.c':'e3ee3dedb2dd049121daedc987abc721ebf0eee4','pokemon-main.h':'1794ab37c1d690eb746382aa6c1662ce3792516c','battle_controllers.h':'9df6ec8a11c297b6b89cd836349330acefa5f3ce','battle_controllers.c':'5357f40ccbc726308216bd5fbf21ed93979ed1f0','battle_controller_player.c':'45bf1a17edaa8050a532f23993acee0a82291028','battle_script_commands.c':'3af09ec7a281b99508f5e0170bb15f535d11df47','overworld.c':'1d6b81c1f6428cd9a31f4349a93c2207db71f1f3','money.c':'88e1fea6400e0dde3ba7e9f1bea75fe9f47ae542','evolution.h':'c9b0cf716d6e25cfa054e988115af60f61bd206e','pokemon.h':'b8b27fc6d9dc3a797b2953fd220bddd67d51987b','species.h':'ec60c142ed72a80caa992991b4d456f500dc3a04','items.h':'aa241fa9ea63d573a2d1599bb67150e43d436b10','pokemon.c':'4b5c197140eb7b21f4fb3377d4cbe3d1a4c01eb0','item_use.c':'1884801d69f341abba8cff6f2699e503f0ccc8c8','wild_encounter.c':'e50855a573c09e3faec5c8f6d6bde6492789ce63','battle_util.c':'8949cdbe5b8936cd595d9048faeb67c587807f18','new_game.c':'80746561b03bc467f4554bfb988cdd3b889457d3','field_control_avatar.c':'ed96a8772598908442f9a0e7d84dbcd86df594ec','field_poison.c':'1b8ae9409415936ed3c8cd03f73e781f67188996','field_player_avatar.c':'5b22ff74c38fefbc3606945ac7f35f3bec303b3c','daycare.c':'ef4eaabb531c483187dd30f8b227c26d04d28f47','daycare-constants.h':'e412d2ab770706c1cb1b813dbe13243eef3b7189','global.h':'f6248506501a8018512dd572accf13df19342f9d'}
};
// Public upstream commit+path avoids unauthenticated Git Data API rate
// limits. The independent existing blob SHA is still authoritative.
const commits={pokefirered:'ce6406d8c2eaf46d543c8a2606de0c3cb1951982',pokeemerald:'d2e25d26edb99e4341377c8c42af1c41e452a635'};
const headers={'flags.h':'include/constants/flags.h','pokemon-main.h':'include/pokemon.h','battle_controllers.h':'include/battle_controllers.h','evolution.h':'src/data/pokemon/evolution.h','pokemon.h':'include/constants/pokemon.h','species.h':'include/constants/species.h','items.h':'include/constants/items.h','daycare-constants.h':'include/constants/daycare.h','global.h':'include/global.h'};
for(const [engine,entries] of Object.entries(pins)){
 const prog=path.join(root,engine==='pokefirered'?'fr':'em'),walk=path.join(root,engine);
 await mkdir(prog,{recursive:true});await mkdir(walk,{recursive:true});
 for(const [file,sha] of Object.entries(entries)){
  const source=headers[file]??('src/'+file);
  const response=await fetch('https://raw.githubusercontent.com/pret/'+engine+'/'+commits[engine]+'/'+source,{signal:AbortSignal.timeout(30000)});
  assert.ok(response.ok,engine+'/'+file+' HTTP '+response.status);
  const bytes=Buffer.from(await response.arrayBuffer());
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha);
  await writeFile(path.join(file==='battle_util.c'||file==='new_game.c'?prog:walk,file),bytes,{flag:'wx'});
  console.log('Verified exact public component '+engine+'/'+file+' '+sha);
 }
}
