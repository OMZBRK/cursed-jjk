# Cursed Floors — Kickoff de l'équipe

> MMORPG Jujutsu Kaisen × structure SAO sur Minecraft · serveur anglophone · nom de travail
> **Statut : pré-production. On ne commence pas encore. Ce document sert à ce que chacun sache quoi faire le jour J.**

---

## 0. La référence : l'artefact

**Tout part de la bible visuelle (artefact) :** https://claude.ai/artifact/6JmAh1rwLKNFJkUdYaSNdW

- C'est la base du projet. En cas de doute, l'artefact fait foi.
- Ce `.md` le résume et ajoute l'organisation (GitHub, rôles, premières tâches).
- Toute décision qui change la bible passe par le Lead, puis la bible est mise à jour. Pas de version parallèle.
- Valeurs marquées « départ » (noms de boss, %, tailles, durées) = à équilibrer, pas gravées dans le marbre.

---

## 1. Le concept en 10 lignes

1. Le Japon est scellé en **49 Floors** : **1 préfecture = 1 Floor** (47) + 2 Floors de fin (Tengen's Barrier, Malevolent Shrine).
2. Les préfectures sont regroupées en **9 régions = 9 arcs**. Chaque région = **une map continue** = une version = un palier de difficulté.
3. Dans une région, les préfectures sont **reliées à pied**. Les frontières sont fermées par des **Veils** qui tombent quand le boss du Floor meurt.
4. Entre deux régions : **Gate torii de Fushimi Inari** (autre map, autre shard).
5. Tout le serveur grimpe ensemble : le **premier clear** d'un boss ouvre la suite pour tout le monde (**Frontline**).
6. **Permadeath** : tu meurs, ton personnage est effacé, tes items tombent au sol, tu recommences de zéro.
7. **Pas de niveau affiché ni de level cap.** La progression passe par les **Grades** (4 → 3 → 2 → 1 → Special) et un exam ouvre chaque région.
8. Combat en **4 piliers** : compétences du personnage, style de combat, énergie occulte, pouvoir occulte (+ un Deck de 6 sorts).
9. **4 types de boss** : boss de Floor, boss de farm, boss hebdo (à la King's Avatar), boss secret.
10. Boutique **cosmétique + confort uniquement** (règles commerciales Mojang : rien qui donne un avantage en combat).

---

## 2. Décisions de game design

### 2.1 Les 9 arcs

| Arc | Région | Floors | Grade | Mécanique signature | Boss d'arc |
|---|---|---|---|---|---|
| 1 Awakening | Kansai | F1–F7 | Grade 4 | Départ à Kyoto, Kyoto Goodwill Event (PvP non létal, choix de l'école) | Biwa Leviathan (Shiga) |
| 2 Disaster | Chūbu | F8–F16 | Grade 3 | Météo hostile, Disaster Curses en world event | Disaster Curse (Yamanashi) |
| 3 Shibuya | Kantō | F17–F23 | Grade 2 | Veils dynamiques : un quartier se scelle en live | Shibuya Incident (Tokyo) |
| 4 Culling Game | Tōhoku | F24–F29 | Grade 2 | Colonies : points par kill, règles votées par le serveur | Colony Master (Miyagi) |
| 5 Domain | Hokkaidō | F30 | Grade 1 | Méga-Floor, blizzard, quête du Domain Expansion | Curse of the White Land |
| 6 Vows | Chūgoku | F31–F35 | Grade 1 | Épreuves de Binding Vow | Shrine Guardian (Hiroshima) |
| 7 Pilgrimage | Shikoku | F36–F39 | Grade 1 | 88 temples = chaîne de donjons | The 88th Seal (Ehime) |
| 8 Inferno | Kyūshū & Okinawa | F40–F47 | Special | Volcans, Sakurajima Colony, archipel | Leviathan of Okinawa |
| 9 Malevolent Shrine | Endgame | F48–F49 | Special | Cœur des barrières, raid final | King of Curses |

### 2.2 Ordre de Kansai (la région de la beta)

| Floor | Préfecture | Town | Boss de Floor |
|---|---|---|---|
| F1 | Kyoto | Kyoto (Town of Beginnings) | Finger Bearer |
| F2 | Osaka | Dōtonbori | Castle Curse |
| F3 | Hyōgo | Port de Kōbe | Okiku of the Well |
| F4 | Nara | Nara Park | Daibutsu Husk (fin de Closed Beta) |
| F5 | Wakayama | Shingū | Nachi Falls Dragon |
| F6 | Mie | Ise | Iga Shadow Clan |
| F7 | Shiga | Hikone | Biwa Leviathan (boss d'arc) |

**Passes entre préfectures** : Tennōzan (Kyoto–Osaka), Fukuchiyama (Kyoto–Hyōgo), Ōsaka-yama (Kyoto–Shiga), Kizu (Kyoto–Nara), Amagasaki (Osaka–Hyōgo), Ikoma (Osaka–Nara), Kinokawa (Osaka–Wakayama), Kōya-san (Nara–Wakayama), Iga (Nara–Mie), Suzuka (Mie–Shiga).

**Règle** : une passe s'ouvre dès que les deux préfectures qu'elle relie sont débloquées.

### 2.3 Gabarit d'un Floor (Kyoto = l'exemple de référence)

`Town (safe) → Fields → Cursed Spots → Hive → Boss Room`, plus sur chaque Floor :

- des **boss de farm** (spots fixes, respawn 30 min – 2 h, timer non affiché) ;
- un **boss hebdo** avec 3 antres possibles ;
- un **secret** ;
- une **Red Zone** (PvP libre, meilleurs minerais) ;
- des **passes** vers les préfectures voisines.

**Kyoto (F1)**, ≈ 2 300 × 2 800 blocs :

- **Ville de Kyoto** (Town) : spawn à Kyoto Station, Kyoto Jujutsu High (Académie), Gion Market, Monument of Life, Gate de Fushimi Inari.
- **Sud = Grade 4, nord = Grade 3.** La nuit : +1 Grade hors Town.
- **Cursed Spots** : Sagano Bamboo Maze, Byōdō-in Phoenix Hall, Ine Funaya.
- **Hive** : Kurama Nest. **Boss Room** : Enryaku-ji Ruins (mont Hiei).
- **Boss de farm** : Bamboo Matriarch (30 min), Hozu River Serpent (45 min), Tengu Captain (1 h), Ore Golem (2 h).
- **Boss hebdo** : Nue, antres à Amanohashidate, Kyōgamisaki et Miyama.
- **Secret** : mont Ōe (Shuten-dōji).
- **Red Zone** : Maizuru Docks.
- **Avant-poste** : Fukuchiyama.
- **Passes** : Tennōzan → Osaka, Fukuchiyama → Hyōgo, Kizu → Nara, Kasagi → Mie, Ōsaka-yama → Shiga.
- **Barrière de région** (infranchissable) vers Fukui / Chūbu.

### 2.4 Permadeath

`PV à 0 → KO 60 s (un allié relève : RCT ou medkit, 10 s immobile) → Mort (timer écoulé ou exécution) → Cursed Remains (corps + inventaire pillables 30 min) → Remnant (fléau à ton nom qui porte ton loot)`

- **Perdu** : le personnage, son Grade, sa technique innée, l'inventaire (sauf 1 item légué), les Fingers.
- **Gardé sur le compte** : cosmétiques, titres, Codex (bestiaire + lieux découverts). Le nom est barré sur le **Monument of Life**.
- **Testament** : 1 item envoyé à un héritier désigné (joueur ou coffre de clan).
- **Pas de mort par l'environnement** : chute, noyade, lave et suffocation = KO, jamais mort.
- **Anti-déco** : le corps reste 60 s en jeu hors des Towns. Town + 50 blocs = totalement safe.

### 2.5 Bestiaire & Malice

- **Malice** = la règle de spawn. Elle monte avec la foule, la nuit (+1 Grade) et les morts de joueurs (pendant 24 h). Elle décide de la densité, du Grade des fléaux et de la chance d'élite.
- **Mobs de Kansai** : Fly Heads, Lantern Wisps, Bamboo Hangers, Deer Husks, Torii Crawlers, Kappa Curses, Tengu Curses, Oni Brutes, Drowned, Shadow Ninja, Rogue Sorcerers (PNJ), Remnants.
- **Rôle de chaque Grade** : Grade 4 = essaims · Grade 3 = mobs à rôle · Grade 2 = élites · Grade 1 = mini-boss · Special = boss.

### 2.6 Les 4 types de boss

| Type | Règle |
|---|---|
| Boss de Floor | Au bout de la Hive. Le premier clear lève les Veils pour tous et donne le Last Attack Bonus. Ensuite, raid rejouable chaque semaine. |
| Boss de farm | Spot fixe, respawn 30 min – 2 h. Loot pour tous au-dessus de 10 % des dégâts + bonus au dernier coup. |
| Boss hebdo | 1 par Floor et par semaine. Le jour est connu, pas l'heure (fenêtre de 4 h). Présages 15 min avant. Spawn dans 1 de 3 antres. PvP libre à 150 blocs. Le dernier coup emporte le loot, vol permis (logique King's Avatar). |
| Boss secret | Condition cachée. Le premier kill donne un artefact unique au serveur. Ensuite : respawn mensuel, loot réduit. |

À ajouter : un **tableau des records** dans chaque Town (temps de clear, dernier coup le plus rapide), avec un titre hebdo pour le record du lundi.

### 2.7 Combat — 4 piliers (détail des caractéristiques à venir du Lead)

1. **Compétences du personnage** : Endurance, Vie, Réserve occulte, Force. *Le système de caractéristiques arrive.*
2. **Style de combat** : techniques d'armes, d'artefacts, de combat à mains nues. Défini par ce qu'on équipe.
3. **Énergie occulte** : Renforcement, Simple Domain, Black Flash, RCT, Domain Expansion.
4. **Pouvoir occulte** : la technique innée, tirée à l'Awakening (après ton premier boss de Floor). 1 par perso. Pas de reroll : la mort fait office de reroll.

| Quand | Déblocage |
|---|---|
| Dès le départ | Black Flash (fenêtre de 0,15 s après un coup → ×2,5 + énergie rendue), style de combat |
| 1er boss de Floor | Awakening |
| À chaque Grade | 1 slot de Binding Vow |
| Grade 3 | Simple Domain |
| Grade 2 | Reverse Cursed Technique |
| Grade 1 + quête d'Hokkaidō | Domain Expansion (sphère de 12 blocs, 10 s, sure-hit, Clash) |

**Tirage de départ de l'Awakening** : Common 60 % · Rare 28 % · Epic 10 % · Legendary 2 %. Pool de la beta : Construction, Puppet Manipulation, Straw Doll, Ratio, Cursed Speech, Blood Manipulation, Boogie Woogie, Heavenly Restriction, Ten Shadows.

### 2.8 Items, story, zones, économie

- **Items** : Arme + Armure + Accessoire + drop de boss → Forge → **Artefact** (rang D → S). 20 **Sukuna's Fingers** sur tout le serveur : le porteur est visible sur la carte, et le Finger tombe à sa mort.
- **Story** : trame Académie en continu + 9 chapitres (1 par région). À chaque fin de chapitre, choix Sorcerer / **Curse User** (pseudo rouge, interdit en Town, prime sur sa tête). À la fin : Continue ou Retraite (Hall of Fame), puis MAJ V2 « New Story ».
- **Économie** : Yen ¥. Entrées : mobs, missions, ventes, boss de farm, votes. Sorties : forge, réparations, taxe market de 5 %, primes. Métiers beta : Mineur, Forgeron.

---

## 3. Technique

- **Stack reprise de Reborn** : launcher Tauri, mod client Fabric (HUD, inventaire, menus, OST), fork serveur Rasengan, proxy Velocity.
- **Spec RedLine à porter** : Player ID, logs, staff tools, Skill Tree + Deck, KO, factions → clans, market.
- **Nouveau** : Permadeath / Remains / Testament, Veils & Gates, Malice, Boss AI, combat (4 piliers, Black Flash, Domains), Académie, Story.
- **Serveurs** : 1 shard par région = 1 monde continu (découpé par préfecture si la charge l'impose) + un pool d'instances pour les Cursed Spots et les Boss Rooms.
- **Données** : PostgreSQL (persos, comptes, Monument) + Redis (cross-shard, état des Veils, Frontline, timers de boss).
- **Échelle des maps** : paysage à 1 bloc ≈ 50 m, villes agrandies. Kansai ≈ 6 600 × 5 000 blocs.

---

## 4. Organisation GitHub

### 4.1 Branches

```
main            ← production : ce qui tourne sur le serveur public. Protégée.
 └── dev        ← intégration : tout le travail validé se rejoint ici. Protégée.
      ├── <prenom1>   ← branche perso de chaque membre
      ├── <prenom2>
      └── …           (9 branches, une par personne)
```

**Règles :**

1. Chacun travaille **uniquement sur sa branche** (`git checkout -b <prenom> dev`).
2. Avant d'ouvrir une PR : `git pull origin dev` dans sa branche, puis régler les conflits chez soi.
3. **PR `<prenom>` → `dev`** : 1 relecture obligatoire, la CI doit passer, puis squash merge.
4. **PR `dev` → `main`** : seulement à un jalon (vertical slice, Closed Beta…), validée par le Lead, avec un tag de version (`v0.2-slice`, `v0.6-closed-beta`, `v0.8-open-beta`, `v1.0`).
5. Personne ne pousse directement sur `dev` ou `main` : protection de branche activée.
6. Pour un gros sujet, une sous-branche est permise : `<prenom>/<sujet>`, mergée dans sa branche perso.
7. Messages de commit courts : `[zone] ce qui change` (ex. `[combat] black flash timing window`).

### 4.2 Structure du repo (monorepo)

```
cursed-floors/
├── docs/          ← ce .md + lien vers l'artefact + specs détaillées par système
├── server/        ← plugins Java sur le fork Rasengan (un module par système)
├── client/        ← mod Fabric
├── launcher/      ← Tauri
├── resourcepack/  ← modèles, textures, sons, VFX
├── maps/          ← fichiers WorldPainter, schematics (via Git LFS)
└── tools/         ← scripts (WorldPainter, export, CI)
```

- **Git LFS obligatoire** pour `.world`, `.schem`, `.blend`, les textures lourdes et l'audio.
- Les mondes Minecraft exportés ne vont **pas** dans Git : on les sort comme release ou on les met sur le stockage du serveur.
- Tickets : GitHub Issues + un board Projects, avec un label par zone (`combat`, `maps`, `client`…) et un milestone par jalon.

---

## 5. Les 9 rôles et leur première tâche (le jour du lancement)

| # | Rôle | Première tâche | Livrable de fin du mois 1 |
|---|---|---|---|
| 1 | Lead / Game design | Spec des caractéristiques (pilier 1) + valider la DA | Doc de spec dans `docs/` |
| 2 | Dev serveur · Combat | Prototype du KO + Black Flash + 1 style de combat | Combat jouable sur un serveur de test |
| 3 | Dev serveur · Systèmes | Player ID, permadeath (Remains, Monument), Veils en prototype | Mourir efface le perso, un Veil s'ouvre via une commande |
| 4 | Dev client | Rebrand du launcher + mod client Reborn (HUD : PV, énergie, Grade) | Launcher qui connecte au serveur de test |
| 5 | Builder · Towns & Hives | Blockout de la ville de Kyoto (gare, Académie, Gion, Fushimi Inari) | Kyoto en gris, navigable |
| 6 | Builder · Terrain | Base WorldPainter du Kansai entier, silhouettes des préfectures, passes | Terrain de Kyoto exporté |
| 7 | 3D / Animation | Fly Head + Finger Bearer (modèle + anims de base) | 1 mob + 1 boss in-game |
| 8 | 2D / UI / VFX | Charte UI (HUD, Deck, fiches) + VFX du Black Flash | Maquettes HUD + 1 VFX |
| 9 | Content & Community | Écrire le tuto de Kyoto Station + l'arc 1 de l'Académie (en anglais), préparer le Discord | Script du tuto + Discord prêt pour les testeurs |

---

## 6. Roadmap (estimations, à recaler après le mois 1)

| Jalon | Contenu | Critère de sortie |
|---|---|---|
| M0–M1 · Pré-prod | DA, kit Kansai, blockout de Kyoto, rebrand Rasengan + launcher | DA validée, Kyoto jouable en gris |
| M2 · Vertical slice | KO + permadeath, 1 style, 2 techniques, Black Flash, 1 Cursed Spot, 1 boss | Un combat qui fait peur de mourir |
| M6 · Closed Beta | F1–F4 en map continue, Veils, boss de farm, Nue, whitelist via le launcher | 4 boss tombés, 0 crash bloquant, 0 mort injuste |
| M8 · Open Beta | Kansai complet, boss d'arc, Curse User, market, Testament | 300 joueurs simultanés tenus |
| M12 · V1.0 | + Chūbu, Simple Domain, clans, Fingers, boutique, **wipe** | Rétention J7 > 30 % |
| M15 → M27 · Saisons | 1 région par saison, fin de l'histoire en S5 → V2 | La Frontline avance chaque saison |

**Règle de cadence** : si les builders sortent moins de 2,5 Floors par mois à la V1, les saisons passent à 4 mois ou on recrute 2 builders.

Les testeurs de la beta gardent le titre **Beater** après le wipe.

---

## 7. En attente

- [ ] Système de caractéristiques détaillé (pilier 1 du combat) — Lead
- [ ] Nom définitif du serveur
- [ ] Prénoms des 9 membres → création des branches
- [ ] Partage de l'artefact avec l'équipe (le lien est privé tant que le Lead ne l'a pas partagé)
