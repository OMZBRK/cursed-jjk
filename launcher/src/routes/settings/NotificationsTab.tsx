import { Bell } from "lucide-react";
import { useSettingsStore } from "../../stores/settings-store";
import { Card, Row, Toggle } from "./ui";

// Notification preferences: stored locally (settings-store); server-side
// delivery will come with /v1/notifications.

export function NotificationsTab() {
  const notif = useSettingsStore((s) => s.notif);
  const setNotif = useSettingsStore((s) => s.setNotif);

  return (
    <Card
      title="Notifications"
      description="Choose what you want to hear about. Saved on this PC for now — server delivery is coming in a future version."
      icon={<Bell className="h-4 w-4" />}
    >
      <Row label="Staff replies" hint="Answers to your reports and requests.">
        <Toggle
          label="Staff reply notifications"
          checked={notif.ticketsEnabled}
          onChange={(v) => setNotif("ticketsEnabled", v)}
        />
      </Row>
      <Row label="Patch notes" hint="Get a summary with every new client version.">
        <Toggle
          label="Patch notes notifications"
          checked={notif.patchEnabled}
          onChange={(v) => setNotif("patchEnabled", v)}
        />
      </Row>
      <Row label="Events" hint="Floor openings, tournaments and in-game announcements.">
        <Toggle
          label="Event notifications"
          checked={notif.eventsEnabled}
          onChange={(v) => setNotif("eventsEnabled", v)}
        />
      </Row>
    </Card>
  );
}
