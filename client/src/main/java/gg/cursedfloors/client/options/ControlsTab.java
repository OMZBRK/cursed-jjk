package gg.cursedfloors.client.options;

import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Options;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * COMMANDES tab (port of Reborn's {@code ControlsTab}): every key by sub-category, one row per action (clear label,
 * one-line help, {@link KeybindButton}). Reborn's own keys (chakra, mudras, Plasmo Voice...) are gone; what is left is
 * the vanilla keys, grouped, plus "Autres touches" for the remaining vanilla and mod keys (debug keys hidden). Mouse
 * and movement options sit with their keys.
 */
public final class ControlsTab extends RowsTab implements SubList {

    private static final int KEY_BTN_W = 96;

    private static final int MOVE = 0, ACTIONS = 1, INVENTORY = 2, CHAT = 3, VIEW = 4, MOUSE = 5, OTHER = 6;
    private static final String[] SUBS = {"Déplacement", "Actions", "Inventaire", "Communication", "Vue et images",
        "Souris", "Autres touches"};

    /** Shown sub-category, kept between openings. */
    private static int chosen = MOVE;

    private record Line(KeyMapping km, String label, String hint) {}

    // ---- SubList ----
    @Override
    public int subCount() {
        return SUBS.length;
    }

    @Override
    public String subName(int i) {
        return SUBS[i];
    }

    @Override
    public int chosen() {
        return chosen;
    }

    @Override
    public void choose(int i) {
        if (i >= 0 && i < SUBS.length) chosen = i;
    }

    @Override
    public boolean resettable() {
        return true;
    }

    /** Sub-category of the mouse settings (redirect of the vanilla mouse screen). */
    static final int SUB_MOUSE = MOUSE;

    @Override
    public void resetSub() {
        Minecraft mc = Minecraft.getInstance();
        if (mc.options == null) return;
        Options o = mc.options;
        for (Line l : lines(chosen, o)) l.km().setKey(l.km().getDefaultKey());
        KeyMapping.resetMapping();
        if (chosen == MOVE) {
            o.autoJump().set(false);
            o.toggleSprint().set(false);
            o.toggleCrouch().set(false);
        } else if (chosen == MOUSE) {
            o.sensitivity().set(0.5);
            o.invertMouseY().set(false);
            o.invertMouseX().set(false);
            o.discreteMouseScroll().set(false);
        }
        o.save();
        invalidateConflicts();
    }

    // ---- content ----
    @Override
    protected void build() {
        Minecraft mc = Minecraft.getInstance();
        if (mc.options == null) return;
        Options o = mc.options;
        int s = chosen >= 0 && chosen < SUBS.length ? chosen : MOVE;

        for (Line l : lines(s, o)) keyRow(l);

        if (s == MOVE) {
            toggle("Saut automatique", "Grimpe les blocs sans appuyer sur Sauter.", o.autoJump().get(),
                v -> { o.autoJump().set(v); SaveQueue.options(); });
            toggle("Sprint en bascule", "Un appui suffit au lieu de maintenir.", o.toggleSprint().get(),
                v -> { o.toggleSprint().set(v); SaveQueue.options(); });
            toggle("Accroupi en bascule", "Un appui suffit au lieu de maintenir.", o.toggleCrouch().get(),
                v -> { o.toggleCrouch().set(v); SaveQueue.options(); });
        } else if (s == MOUSE) {
            // Minecraft stores 0..1 where 1 = "hyperspeed" (x2)
            slider("Sensibilité", "Vitesse de la caméra à la souris.", (int) Math.round(o.sensitivity().get() * 200), 0,
                200, "%", v -> { o.sensitivity().set(v / 200.0); SaveQueue.options(); });
            toggle("Inverser l'axe vertical", "Haut et bas de la souris inversés.", o.invertMouseY().get(),
                v -> { o.invertMouseY().set(v); SaveQueue.options(); });
            toggle("Inverser l'axe horizontal", "Gauche et droite de la souris inversés.", o.invertMouseX().get(),
                v -> { o.invertMouseX().set(v); SaveQueue.options(); });
            toggle("Défilement discret", "Molette : un cran = un objet, quelle que soit la vitesse.",
                o.discreteMouseScroll().get(), v -> { o.discreteMouseScroll().set(v); SaveQueue.options(); });
        }
        spacer(4);
    }

    /** A key row: when the key is shared, the help line says with which action (in red). */
    private void keyRow(Line l) {
        KeyMapping km = l.km();
        String conflict = conflictOf(km);
        String hint = conflict != null ? "Déjà prise par " + conflict + " : choisis une autre touche." : l.hint();
        alertHint = conflict != null;
        row(l.label(), hint, (cx, cy, cw) -> {
            int w = Math.min(KEY_BTN_W, cw);
            return new KeybindButton(cx + cw - w, cy, w, WIDGET_H, km);
        });
    }

    // ---- key lists ----
    @SuppressWarnings("unchecked")
    private static final List<Line>[] CACHE = new List[SUBS.length];
    private static Options cacheOptions;
    private static String cacheLang;
    private static int cacheCount = -1;

    private static List<Line> lines(int s, Options o) {
        if (o != cacheOptions || o.keyMappings.length != cacheCount || !Objects.equals(o.languageCode, cacheLang)) {
            java.util.Arrays.fill(CACHE, null);
            cacheOptions = o;
            cacheCount = o.keyMappings.length;
            cacheLang = o.languageCode;
        }
        List<Line> l = CACHE[s];
        if (l == null) {
            l = buildLines(s, o);
            CACHE[s] = l;
        }
        return l;
    }

    private static List<Line> buildLines(int s, Options o) {
        List<Line> l = new ArrayList<>();
        switch (s) {
            case MOVE -> {
                add(l, o.keyUp, "Avancer", null);
                add(l, o.keyDown, "Reculer", null);
                add(l, o.keyLeft, "Gauche", null);
                add(l, o.keyRight, "Droite", null);
                add(l, o.keyJump, "Sauter", null);
                add(l, o.keyShift, "S'accroupir", null);
                add(l, o.keySprint, "Sprinter", null);
            }
            case ACTIONS -> {
                add(l, o.keyAttack, "Attaquer", "Frapper, casser un bloc.");
                add(l, o.keyUse, "Utiliser", "Objet en main, porte, bloc.");
                add(l, o.keyPickItem, "Choisir le bloc", "Prend en main le bloc visé.");
                add(l, o.keySwapOffhand, "Main secondaire", "Échange les objets des deux mains.");
                add(l, o.keyDrop, "Jeter", "L'objet en main ; avec Ctrl, toute la pile.");
            }
            case INVENTORY -> {
                add(l, o.keyInventory, "Inventaire", null);
                for (int i = 0; i < o.keyHotbarSlots.length; i++) {
                    add(l, o.keyHotbarSlots[i], "Emplacement " + (i + 1), i == 0 ? "Une touche par case de la barre." : null);
                }
            }
            case CHAT -> {
                add(l, o.keyChat, "Tchat", "Parler en RP.");
                add(l, o.keyCommand, "Commande", "Ouvre le tchat sur \"/\".");
                add(l, o.keyPlayerList, "Liste des joueurs", "Qui est en ligne.");
                add(l, o.keySocialInteractions, "Interactions sociales", "Masquer ou signaler un joueur.");
            }
            case VIEW -> {
                add(l, o.keyTogglePerspective, "Changer de vue", "1re personne, de dos, de face.");
                add(l, o.keySmoothCamera, "Caméra cinématique", "Mouvements de caméra lisses.");
                add(l, o.keyToggleGui, "Masquer l'interface", "Pour les captures.");
                add(l, o.keyScreenshot, "Capture d'écran", null);
                add(l, o.keyFullscreen, "Plein écran", null);
                add(l, o.keyAdvancements, "Progrès", null);
            }
            case MOUSE -> { }
            case OTHER -> {
                // vanilla and mod keys no other row shows (debug keys hidden)
                Set<KeyMapping> shown = Collections.newSetFromMap(new IdentityHashMap<>());
                for (int i = 0; i < SUBS.length; i++) {
                    if (i != OTHER) for (Line x : lines(i, o)) shown.add(x.km());
                }
                for (KeyMapping km : o.keyMappings) {
                    if (shown.contains(km) || KeyMapping.Category.DEBUG.equals(km.getCategory())) continue;
                    add(l, km, Component.translatable(km.getName()).getString(), null);
                }
            }
            default -> { }
        }
        return l;
    }

    private static void add(List<Line> l, KeyMapping km, String label, String hint) {
        if (km != null) l.add(new Line(km, label, hint));
    }

    /** Label of a key as shown in this tab (French), or its translated name. */
    static String labelOf(KeyMapping km) {
        Options o = Minecraft.getInstance().options;
        if (o != null) {
            for (int s = 0; s < SUBS.length; s++) {
                if (s == OTHER) continue;
                for (Line l : lines(s, o)) if (l.km() == km) return l.label();
            }
        }
        return Component.translatable(km.getName()).getString();
    }

    // ---- conflicts (vanilla rule: same key, not both on their defaults; debug keys ignored) ----
    private static final Map<KeyMapping, String> CONFLICTS = new IdentityHashMap<>();
    private static boolean conflictsValid;

    static void invalidateConflicts() {
        conflictsValid = false;
    }

    /** Label of another action using the same key, or null. */
    static String conflictOf(KeyMapping km) {
        if (!conflictsValid) computeConflicts();
        return CONFLICTS.get(km);
    }

    private static void computeConflicts() {
        CONFLICTS.clear();
        conflictsValid = true;
        Options o = Minecraft.getInstance().options;
        if (o == null) return;
        KeyMapping[] all = o.keyMappings;
        for (KeyMapping a : all) {
            if (a.isUnbound() || KeyMapping.Category.DEBUG.equals(a.getCategory())) continue;
            for (KeyMapping b : all) {
                if (b == a || b.isUnbound() || KeyMapping.Category.DEBUG.equals(b.getCategory())) continue;
                if (a.same(b) && (!a.isDefault() || !b.isDefault())) {
                    CONFLICTS.putIfAbsent(a, labelOf(b));
                }
            }
        }
    }
}
