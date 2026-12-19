(() => {
  "use strict";

  const form = document.getElementById("savings-form");
  const amountInput = document.getElementById("amount");
  const statusMessage = document.getElementById("status-message");

  function showMessage(message, type) {
    statusMessage.textContent = message;
    statusMessage.className = `status ${type || ""}`;
  }

  // RFC 5545 TEXT escaping: backslash, line breaks, comma and semicolon.
  function escapeIcsText(value) {
    return String(value)
      .replace(/\\/g, "\\\\")
      .replace(/\r?\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  }

  function toIcsUtc(date) {
    return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  }

  function makeCalendar(amount) {
    const now = new Date();
    const uidSeed = `${now.getTime()}-${Math.random().toString(36).slice(2)}`;
    const reminders = [
      { ms: 5 * 60 * 1000, title: `${amount} CHF ins Sparschwein` },
      { ms: 7 * 24 * 60 * 60 * 1000, title: `${amount} CHF ins Sparschwein` },
      { ms: 14 * 24 * 60 * 60 * 1000, title: `${amount} CHF ins Sparschwein` },
      { ms: 21 * 24 * 60 * 60 * 1000, title: "Nun kauf dir was Schönes" }
    ];

    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Sparschwein//DE",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH"
    ];

    reminders.forEach((item, index) => {
      const start = new Date(now.getTime() + item.ms);
      // A one-minute duration makes this a valid calendar event.
      const end = new Date(start.getTime() + 60 * 1000);
      const title = escapeIcsText(item.title);
      lines.push(
        "BEGIN:VEVENT",
        `UID:${uidSeed}-${index}@sparschwein.app`,
        `DTSTAMP:${toIcsUtc(new Date())}`,
        `DTSTART:${toIcsUtc(start)}`,
        `DTEND:${toIcsUtc(end)}`,
        `SUMMARY:${title}`,
        "DESCRIPTION:Sparschwein-Ziel",
        "STATUS:CONFIRMED",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "DESCRIPTION:Erinnerung",
        "TRIGGER:PT0S",
        "END:VALARM",
        "END:VEVENT"
      );
    });

    lines.push("END:VCALENDAR");
    // RFC 5545 requires CRLF line endings.
    return lines.join("\r\n") + "\r\n";
  }

  async function deliverCalendar(content) {
    const file = new File([content], "sparschwein-termine.ics", {
      type: "text/calendar;charset=utf-8"
    });

    // On supported iPhones, the share sheet is the most reliable route
    // to opening/importing an .ics file in Calendar.
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: "Sparschwein-Kalendertermine"
      });
      return "share";
    }

    // Fallback for browsers without file sharing.
    const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sparschwein-termine.ics";
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Delay revocation so Safari has time to start the download/open action.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return "download";
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const raw = amountInput.value.trim();
    const amount = Number(raw);
    if (!raw || !Number.isFinite(amount) || amount <= 0) {
      showMessage("Bitte gib eine gültige Zahl größer als 0 ein.", "error");
      amountInput.focus();
      return;
    }

    const button = document.getElementById("add-button");
    button.disabled = true;
    button.textContent = "Wird vorbereitet …";

    try {
      const result = await deliverCalendar(makeCalendar(raw));
      if (result === "share") {
        showMessage("Kalenderdatei wurde geteilt. Wähle „Kalender“ bzw. öffne die Datei, um die vier Termine hinzuzufügen.", "success");
      } else {
        showMessage("Die .ics-Datei wurde erstellt. Tippe sie in „Dateien“ an und wähle „Zum Kalender hinzufügen“ bzw. öffne sie mit Kalender.", "success");
      }
    } catch (error) {
      if (error && error.name === "AbortError") {
        showMessage("Teilen abgebrochen. Es wurden keine Termine hinzugefügt.", "info");
      } else {
        console.error(error);
        showMessage("Die Kalenderdatei konnte nicht übergeben werden. Bitte versuche es erneut oder öffne die App in Safari.", "error");
      }
    } finally {
      button.disabled = false;
      button.textContent = "Kalendertermine erstellen";
    }
  });
})();
