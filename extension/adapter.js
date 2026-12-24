// Isolated, best-effort Meet DOM adapter. Never scrape unrelated page text.
globalThis.MeetCaptionAdapter = {
  rows() {
    return [...document.querySelectorAll('div[jsname="tgaKEf"]')].flatMap(
      (element) => {
        const speaker = element.querySelector(".NWpY1d")?.textContent?.trim(),
          text = element.querySelector(".ygicle")?.textContent?.trim();
        return text && element.getClientRects().length
          ? [{ element, speaker: speaker || "Speaker", text }]
          : [];
      },
    );
  },
};
