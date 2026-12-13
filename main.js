(function () {
  var canvas = document.getElementById('shore');
  var ctx = canvas.getContext('2d');
  var slider = document.getElementById('day');
  var W = canvas.width, H = canvas.height;
  var data = window.BIRB_DATA && window.BIRB_DATA.weather;
  var daily = data && data.daily;
  var units = (data && data.units) || {};
  var n = (daily && daily.time) ? daily.time.length : 0;
  var idx = 0, t = 0;
  var playing = false, playAcc = 0;
  var STEP = 0.25; // seconds per day while playing the year
  var LUNAR = 1.9323; // semi-diurnal tide cycles per day (about 12.4 h each)

  function num(key, i) {
    var a = daily && daily[key];
    var v = a ? a[i] : null;
    return (v === null || v === undefined || isNaN(v)) ? null : Number(v);
  }
  function show(v, d) { return v === null ? '-' : v.toFixed(d); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function dateLabel(s) {
    var p = s.split('-');
    var dt = new Date(+p[0], +p[1] - 1, +p[2]);
    return dt.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  // tide height from -1 (low) to 1 (high); the range swells and shrinks on a ~14.8 day spring/neap cycle
  function tideAt(d) {
    var spring = 0.55 + 0.45 * Math.abs(Math.cos(Math.PI * d / 14.77));
    return spring * Math.sin(2 * Math.PI * LUNAR * d);
  }

  if (n === 0) {
    ctx.fillStyle = '#234';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No weather data found (data-weather.js missing?)', W / 2, H / 2);
    return;
  }

  slider.max = n - 1;
  slider.addEventListener('input', function () {
    idx = +slider.value;
    playing = false;
  });

  // play the whole year: press P or click the beach
  function togglePlay() {
    if (!playing && idx >= n - 1) idx = 0;
    playing = !playing;
    playAcc = 0;
  }
  canvas.addEventListener('click', togglePlay);
  document.addEventListener('keydown', function (e) {
    if (e.key && e.key.toLowerCase() === 'p') togglePlay();
  });

  function draw() {
    var tmax = num('temperature_2m_max', idx);
    var tmin = num('temperature_2m_min', idx);
    var wind = num('wind_speed_10m_max', idx);
    var rain = num('precipitation_sum', idx);
    var snow = num('snowfall_sum', idx);
    var warm = clamp(((tmax === null ? 5 : tmax) + 5) / 30, 0, 1);

    // tide: the day's position in the cycle plus a slow live wobble so the water always breathes
    var level = clamp(tideAt(idx) + 0.08 * Math.sin(t * 2.6), -1, 1);
    var rising = tideAt(idx + 0.01) > tideAt(idx);
    var springTide = Math.abs(Math.cos(Math.PI * idx / 14.77)) > 0.8;
    var waterY = 246 - level * 14; // high tide pushes the waterline up the sand

    // sky: cold blue on frosty days, brighter on warm ones
    var g = ctx.createLinearGradient(0, 0, 0, 170);
    g.addColorStop(0, 'rgb(' + Math.round(110 + 110 * warm) + ',' + Math.round(160 + 40 * warm) + ',' + Math.round(225 - 30 * warm) + ')');
    g.addColorStop(1, '#d9f0ff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 170);

    // sea fills the lower area, then the sand is laid over it up to the waterline
    ctx.fillStyle = '#2a7fa8';
    ctx.fillRect(0, 170, W, H - 170);

    // wet sand strip just under the waterline
    ctx.fillStyle = '#bfa878';
    ctx.fillRect(0, waterY, W, 12);

    // dry sand
    ctx.fillStyle = '#e8d29a';
    ctx.fillRect(0, waterY + 12, W, H - waterY - 12);

    // foam line along the waterline: taller on windy days
    var amp = 2 + (wind === null ? 0 : wind / 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (var x = 0; x <= W; x += 8) {
      var y = waterY + Math.sin(x * 0.04 + t * 2) * amp;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // wind streaks, kept in the lower sky so they never cross the text panel
    if (wind !== null && wind > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      var streaks = Math.min(20, Math.round(wind / 4));
      for (var i = 0; i < streaks; i++) {
        var sx = (i * 131 + t * wind * 10) % W;
        var sy = 132 + (i * 53) % 34;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 18, sy);
        ctx.stroke();
      }
    }

    // rain
    if (rain !== null && rain > 0) {
      ctx.strokeStyle = 'rgba(40,60,90,0.6)';
      ctx.lineWidth = 1;
      for (var r = 0; r < 40; r++) {
        var rx = (r * 89 + t * 60) % W;
        var ry = (r * 37 + t * 200) % H;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 10);
        ctx.stroke();
      }
    }

    // snow
    if (snow !== null && snow > 0) {
      ctx.fillStyle = '#ffffff';
      for (var s = 0; s < 40; s++) {
        var fx = (s * 61 + Math.sin(t + s) * 10) % W;
        var fy = (s * 37 + t * 30) % H;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // info panel: a solid backing so the text reads clearly over rain and wind
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillRect(8, 8, 300, 144);

    var tu = units.temperature_2m_max || 'C';
    var wu = units.wind_speed_10m_max || 'km/h';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#0b2a3a';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(dateLabel(daily.time[idx]), 16, 34);
    ctx.font = '18px sans-serif';
    ctx.fillText('High ' + show(tmax, 1) + ' ' + tu + '   Low ' + show(tmin, 1) + ' ' + tu, 16, 62);
    ctx.fillText('Wind up to ' + show(wind, 0) + ' ' + wu, 16, 88);
    ctx.fillText('Rain ' + show(rain, 1) + ' mm   Snow ' + show(snow, 1) + ' cm', 16, 114);
    ctx.fillText('Tide ' + (rising ? 'rising' : 'falling') + (springTide ? ', spring tide' : ', neap-ish'), 16, 140);
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Day ' + (idx + 1) + ' of ' + n, W - 16, 24);

    // play hint bottom right, with its own backing so it reads over the sea
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(W - 232, H - 26, 224, 20);
    ctx.fillStyle = '#0b2a3a';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(playing ? 'Playing the year: P or click to pause' : 'P or click: play the year', W - 14, H - 12);
  }

  function frame() {
    t += 0.016;
    if (playing) {
      playAcc += 0.016;
      if (playAcc >= STEP) {
        playAcc = 0;
        if (idx >= n - 1) {
          playing = false;
        } else {
          idx += 1;
        }
      }
      slider.value = idx;
    } else {
      slider.value = idx;
    }
    draw();
    requestAnimationFrame(frame);
  }
  frame();
})();
