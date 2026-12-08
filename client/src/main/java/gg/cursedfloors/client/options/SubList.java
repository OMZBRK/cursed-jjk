package gg.cursedfloors.client.options;

/**
 * Tab split into sub-categories (list on the left panel, rows of the chosen one on the right panel, its title with
 * "Reinitialiser la section"). After {@link #choose}, the screen calls {@link SettingsTab#layout} again and scrolls
 * back to the top.
 */
public interface SubList {

    int subCount();

    /** Label of sub-category {@code i} in the list. */
    String subName(int i);

    default boolean subVisible(int i) {
        return true;
    }

    int chosen();

    void choose(int i);

    /** Title of the right panel; the sub-category name by default. */
    default String subTitle() {
        return subName(chosen());
    }

    /** "Reinitialiser la section" offered for the shown sub-category. */
    default boolean resettable() {
        return false;
    }

    /** Resets the shown sub-category to its defaults (after the screen's confirmation). */
    default void resetSub() {}
}
