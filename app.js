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

  function openCalendar(content) {
    const blob = new Blob([content], {
        type: "text/calendar;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);

    // Neuen Tab direkt beim Button-Klick öffnen.
    const calendarWindow = window.open("about:blank", "_blank");

    if (calendarWindow) {
        calendarWindow.location.href = url;

        // URL nicht sofort löschen.
        window.setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 5 * 60 * 1000);

        return true;
    }

    // Fallback, falls Safari den neuen Tab blockiert.
    window.location.href = url;

    window.setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 5 * 60 * 1000);

    return false;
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
      const opened = openCalendar(makeCalendar(raw));

      if (opened) {
          showMessage(
              "Die Kalenderdatei wurde in einem neuen Tab geöffnet. Folge dort den iOS-Hinweisen, um die vier Termine hinzuzufügen.",
              "success"
          );
      } else {
          showMessage(
              "Die Kalenderdatei wird geöffnet. Folge den iOS-Hinweisen, um die Termine hinzuzufügen.",
              "info"
          );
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
