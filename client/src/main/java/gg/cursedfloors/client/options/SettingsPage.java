package gg.cursedfloors.client.options;

import java.util.function.Consumer;

/** Page described by a function (the {@link RowsTab} DSL), replayed at each pass like an ordinary tab. */
public final class SettingsPage extends RowsTab {

    private final Consumer<SettingsPage> content;

    public SettingsPage(Consumer<SettingsPage> content) {
        this.content = content;
    }

    @Override
    protected void build() {
        content.accept(this);
    }
}
