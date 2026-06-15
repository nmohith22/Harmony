const { ipcRenderer } = require('electron');
const fs = require('fs');
const path = require('path');
const logFile = path.join(__dirname, 'debug.log');
fs.writeFileSync(logFile, 'App started\n');

window.addEventListener('error', (event) => {
  fs.appendFileSync(logFile, `JS Error: ${event.message} at ${event.filename}:${event.lineno}\n`);
});

window.addEventListener('unhandledrejection', (event) => {
  fs.appendFileSync(logFile, `Unhandled Promise Rejection: ${event.reason}\n`);
});

  const btnClose = document.getElementById('btnClose');
  const btnYtMusic = document.getElementById('btnYtMusic');
  const ytModal = document.getElementById('ytModal');
  const btnMinimizeYt = document.getElementById('btnMinimizeYt');
  const mainPlayer = document.getElementById('mainPlayer');
  const ytWebview = document.getElementById('ytWebview');

  const trackTitle = document.getElementById('trackTitle');
  const trackArtist = document.getElementById('trackArtist');
  const albumArt = document.getElementById('albumArt');
  const btnPlayPause = document.getElementById('btnPlayPause');
  const btnPrev = document.getElementById('btnPrev');
  const btnNext = document.getElementById('btnNext');

  fs.appendFileSync(logFile, `Elements loaded. btnYtMusic is ${!!btnYtMusic}\n`);


let isYtMusicOpen = false;
let isPlaying = false;

btnClose.addEventListener('click', () => {
  ipcRenderer.send('close-app');
});

btnYtMusic.addEventListener('click', () => {
  document.querySelector('.drag-area-yt').innerText = "YouTube Music";
  try {
    if (!ytWebview.getURL().includes("music.youtube.com")) {
       ytWebview.src = "https://music.youtube.com/";
    }
  } catch(e) {}
  isYtMusicOpen = true;
  ytModal.classList.add('active');
  mainPlayer.style.opacity = '0';
  mainPlayer.style.pointerEvents = 'none';
  ipcRenderer.send('resize-window', { width: 1000, height: 700 });
});

const btnAppleMusic = document.getElementById('btnAppleMusic');
if (btnAppleMusic) {
  btnAppleMusic.addEventListener('click', () => {
    document.querySelector('.drag-area-yt').innerText = "Apple Music";
    try {
      if (!ytWebview.getURL().includes("music.apple.com")) {
         ytWebview.src = "https://music.apple.com/";
      }
    } catch(e) {}
    isYtMusicOpen = true;
    ytModal.classList.add('active');
    mainPlayer.style.opacity = '0';
    mainPlayer.style.pointerEvents = 'none';
    ipcRenderer.send('resize-window', { width: 1000, height: 700 });
  });
}

const btnSpotify = document.getElementById('btnSpotify');
if (btnSpotify) {
  btnSpotify.addEventListener('click', () => {
    document.querySelector('.drag-area-yt').innerText = "Spotify";
    try {
      if (!ytWebview.getURL().includes("open.spotify.com")) {
         ytWebview.src = "https://open.spotify.com/";
      }
    } catch(e) {}
    isYtMusicOpen = true;
    ytModal.classList.add('active');
    mainPlayer.style.opacity = '0';
    mainPlayer.style.pointerEvents = 'none';
    ipcRenderer.send('resize-window', { width: 1000, height: 700 });
  });
}

btnMinimizeYt.addEventListener('click', () => {
  isYtMusicOpen = false;
  ytModal.classList.remove('active');
  mainPlayer.style.opacity = '1';
  mainPlayer.style.pointerEvents = 'auto';
  ipcRenderer.send('resize-window', { width: 600, height: 300 });
});

let currentProgress = 0;
let dominantColor = { r: 255, g: 0, b: 0 };

// Control YT Music
btnPlayPause.addEventListener('click', () => {
  ytWebview.executeJavaScript(`document.querySelector('.ytmusic-player-bar.play-pause-button')?.click();`);
});
btnPrev.addEventListener('click', () => {
  ytWebview.executeJavaScript(`document.querySelector('.ytmusic-player-bar.previous-button')?.click();`);
});
btnNext.addEventListener('click', () => {
  ytWebview.executeJavaScript(`document.querySelector('.ytmusic-player-bar.next-button')?.click();`);
});

// Poll YT Music for song info
setInterval(async () => {
  if (!ytWebview.isLoading()) {
    try {
      const data = await ytWebview.executeJavaScript(`
        (async () => {
          const titleEl = document.querySelector('.ytmusic-player-bar .title');
          const artistEl = document.querySelector('.ytmusic-player-bar .subtitle');
          const imgEl = document.querySelector('.ytmusic-player-bar img');
          const playBtn = document.querySelector('.ytmusic-player-bar.play-pause-button');
          
          let progress = 0;
          const player = document.getElementById('movie_player');
          if (player && player.getDuration) {
             const duration = player.getDuration();
             if (duration > 0) {
               progress = player.getCurrentTime() / duration;
             }
          }

          let imgUrl = imgEl ? imgEl.src : null;
          let imgUrlHighRes = imgUrl;
          if (imgUrl) {
            imgUrlHighRes = imgUrl.replace(/=w\\d+-h\\d+.*?$/, '=w1024-h1024-l90-rj');
          }

          window.__lastImgUrl = window.__lastImgUrl || '';
          window.__lastColor = window.__lastColor || null;

          let color = window.__lastColor;

          if (imgUrlHighRes && imgUrlHighRes !== window.__lastImgUrl) {
             try {
                const img = new Image();
                img.crossOrigin = "Anonymous";
                img.src = imgUrlHighRes;
                await new Promise((resolve) => {
                   img.onload = resolve;
                   img.onerror = resolve;
                });
                const cvs = document.createElement('canvas');
                cvs.width = 50; cvs.height = 50;
                const ctx = cvs.getContext('2d');
                ctx.drawImage(img, 0, 0, 50, 50);
                const px = ctx.getImageData(0,0,50,50).data;
                let r=0,g=0,b=0;
                for(let i=0; i<px.length; i+=4){
                   r+=px[i]; g+=px[i+1]; b+=px[i+2];
                }
                const count = px.length/4;
                color = { r: Math.round(r/count), g: Math.round(g/count), b: Math.round(b/count) };
                
                window.__lastImgUrl = imgUrlHighRes;
                window.__lastColor = color;
             } catch(e) {}
          }

          let rawTitle = titleEl ? (titleEl.title || titleEl.innerText || titleEl.textContent) : '';
          let rawArtist = artistEl ? (artistEl.title || artistEl.innerText || artistEl.textContent) : '';

          // Bulletproof fallback: YouTube Music always updates the document.title to "Song - Artist - YouTube Music"
          if (!rawTitle || rawTitle.trim() === '') {
             let docTitle = document.title || '';
             if (docTitle && docTitle !== 'YouTube Music') {
                 let parts = docTitle.split(' - ');
                 if (parts.length >= 3) {
                     rawTitle = parts[0];
                     rawArtist = parts[parts.length - 2];
                 } else if (parts.length === 2) {
                     rawTitle = parts[0];
                 }
             }
          }

          return {
            title: rawTitle && rawTitle.trim() !== '' ? rawTitle : 'Not Playing',
            artist: rawArtist && rawArtist.trim() !== '' ? rawArtist : 'Connect to Media',
            img: imgUrlHighRes,
            isPlaying: playBtn ? playBtn.title.toLowerCase().includes('pause') : false,
            progress: progress,
            color: color,
            rawHtml: document.querySelector('ytmusic-player-bar') ? document.querySelector('ytmusic-player-bar').innerHTML : 'No bar'
          };
        })()
      `);

      if (data && data.rawHtml && data.rawHtml !== 'No bar') {
        const fs = require('fs');
        const path = require('path');
        const dumpPath = path.join(__dirname, 'yt-dom.html');
        if (!fs.existsSync(dumpPath)) {
           fs.writeFileSync(dumpPath, data.rawHtml);
        }
      }

      if (data) {
        trackTitle.innerText = data.title || 'Not Playing';
        trackArtist.innerText = data.artist || 'Connect to Media';
        
        const iconPlay = document.getElementById('iconPlay');
        const iconPause = document.getElementById('iconPause');
        if (iconPlay && iconPause) {
          if (data.isPlaying) {
            iconPlay.style.display = 'none';
            iconPause.style.display = 'block';
          } else {
            iconPlay.style.display = 'block';
            iconPause.style.display = 'none';
          }
        }
        
        currentProgress = data.progress;

        if (data.color) {
           dominantColor = data.color;
           // Base entire UI color directly off the album cover to match perfectly
           document.documentElement.style.setProperty('--bg-color', `rgba(${dominantColor.r}, ${dominantColor.g}, ${dominantColor.b}, 0.75)`);
        }

        if (data.img && data.img !== albumArt.getAttribute('data-src')) {
          albumArt.setAttribute('data-src', data.img);
          albumArt.innerHTML = `<img src="${data.img}" alt="Album Art" style="width: 100%; height: 100%; object-fit: cover;">`;
        }
      }
    } catch (e) {
      // ignore
    }
  }
}, 500);

// Visualizer Setup
async function setupVisualizer() {
  const canvas = document.getElementById('visualizer');
  const ctx = canvas.getContext('2d');
  
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  });

  // Seeking functionality
  const seekRegion = document.getElementById('seekRegion');
  if (seekRegion) {
    seekRegion.addEventListener('click', (e) => {
      const rect = seekRegion.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const percentage = x / rect.width;
      
      console.log('Seeking to percentage:', percentage);
      
      ytWebview.executeJavaScript(`
        (() => {
          try {
            const player = document.getElementById('movie_player');
            if (player && player.getDuration) {
              const targetSeconds = Math.round(player.getDuration() * ${percentage});
              player.seekTo(targetSeconds, true);
              console.log('Seeked to', targetSeconds);
            }
          } catch(e) {}
        })();
      `);
    });
  }

  try {
    const sourceId = await ipcRenderer.invoke('get-desktop-audio-stream-id');
    if (!sourceId) return;

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: sourceId
        }
      },
      video: {
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: sourceId
        }
      }
    });

    const audioCtx = new AudioContext();
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    
    analyser.fftSize = 256; // Lower fftSize = fewer, thicker bars
    source.connect(analyser);

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    function renderFrame() {
      requestAnimationFrame(renderFrame);
      analyser.getByteFrequencyData(dataArray);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Calculate thicker bars that span the screen
      const barWidth = (canvas.width / bufferLength) * 1.5;
      let x = 0;

      // Cap the max height of the waveform so it stops exactly below the album cover/controls (top 130px is reserved)
      const maxBarHeight = canvas.height - 135;

      for (let i = 0; i < bufferLength; i++) {
        let val = dataArray[i];
        
        // Tone down intensity by applying an exponential curve
        // This requires the audio to be significantly louder to hit the top of the app
        const normalized = val / 255;
        const curve = Math.pow(normalized, 2.5); // 2.5 exponent sharply suppresses medium-low values
        const barHeight = curve * maxBarHeight;
        
        const isListened = (x / canvas.width) <= currentProgress;

        let r = dominantColor.r;
        let g = dominantColor.g;
        let b = dominantColor.b;

        // Brighten waveform for high contrast against dark background
        let waveR = Math.min(255, r + 80);
        let waveG = Math.min(255, g + 80);
        let waveB = Math.min(255, b + 80);

        if (isListened) {
            ctx.fillStyle = `rgba(${waveR},${waveG},${waveB}, 1.0)`;
        } else {
            ctx.fillStyle = `rgba(${waveR},${waveG},${waveB}, 0.25)`;
        }

        ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);

        x += barWidth + 1;
      }
    }

    renderFrame();
  } catch (err) {
    console.error('Failed to get audio', err);
  }
}
setupVisualizer();
