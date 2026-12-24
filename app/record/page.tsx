export default function Page() {
  return (
    <main style={{ maxWidth: 680, margin: "4rem auto", padding: "0 20px" }}>
      <h1>Record a Google Meet call</h1>
      <p>Use the Meeting Intelligence extension on your joined call. Headphones work because the extension captures sound played by Meet directly.</p>
      <a className="button primary" href="/MeetIntel_Extension.zip" download>Download Chrome extension</a>
      <ol>
        <li>Download the ZIP above. In Windows, right-click it and choose <strong>Extract All</strong>.</li>
        <li>In Chrome, open chrome://extensions, enable Developer mode, choose Load unpacked and select the extracted folder containing manifest.json.</li>
        <li>Join or reload your Meet call. Open the extension, check the destination website, confirm participant agreement, then click Record this meeting.</li>
        <li>To include yourself, first grant microphone access from the extension and select Include my voice. Use English Meet controls and the same default microphone in Chrome and Meet.</li>
        <li>Mark decisions, action items or scope changes during the call. Stop and save. Your website opens the finished audio automatically. Review the project and choose Generate meeting intelligence.</li>
      </ol>
      <p>Recording works locally without signing in or supplying an AI key. AI report generation is a separate workflow.</p>
    </main>
  );
}
