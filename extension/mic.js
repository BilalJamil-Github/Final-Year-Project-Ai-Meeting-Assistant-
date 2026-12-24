document.querySelector('button').onclick = async () => {
  const status = document.querySelector('[role=status]');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({audio:true});
    stream.getTracks().forEach(t => t.stop());
    status.textContent = 'Ready. Return to Meet and select Include my voice.';
  } catch(e) { status.textContent = 'Microphone access failed: '+e.message; }
};
