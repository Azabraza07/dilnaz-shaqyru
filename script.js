// === Countdown Timer ===
(function initCountdown() {
  const target = new Date('2026-08-14T19:00:00+05:00').getTime();

  const daysEl = document.getElementById('days');
  const hoursEl = document.getElementById('hours');
  const minutesEl = document.getElementById('minutes');
  const secondsEl = document.getElementById('seconds');

  function update() {
    const now = Date.now();
    const diff = target - now;

    if (diff <= 0) {
      daysEl.textContent = '0';
      hoursEl.textContent = '0';
      minutesEl.textContent = '0';
      secondsEl.textContent = '0';
      return;
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    daysEl.textContent = days;
    hoursEl.textContent = hours;
    minutesEl.textContent = minutes;
    secondsEl.textContent = seconds;
  }

  update();
  setInterval(update, 1000);
})();

// === Scroll Animations (Intersection Observer) ===
(function initScrollAnimations() {
  const elements = document.querySelectorAll('.fade-in, .fade-in-right, .fade-in-left, .zoom-in');

  if (!elements.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.15,
      rootMargin: '0px 0px -40px 0px',
    }
  );

  elements.forEach((el) => observer.observe(el));
})();

// === Music Player ===
(function initMusic() {
  const audio = document.getElementById('bg-music');
  const btn = document.getElementById('music-toggle');

  if (!audio || !btn) return;

  let isPlaying = false;

  function play() {
    audio.play().then(() => {
      isPlaying = true;
      btn.classList.remove('paused');
      btn.classList.add('playing');
    }).catch(() => {});
  }

  function pause() {
    audio.pause();
    isPlaying = false;
    btn.classList.add('paused');
    btn.classList.remove('playing');
  }

  // Splash screen — start music on button click
  const splash = document.getElementById('splash');
  const splashBtn = document.getElementById('splash-btn');

  if (splash && splashBtn) {
    splashBtn.addEventListener('click', function () {
      // Start music
      audio.volume = 0.4;
      play();

      // Unlock scroll and reset to top before revealing content
      document.documentElement.classList.remove('no-scroll');
      window.scrollTo(0, 0);

      // Fade out splash
      splash.classList.add('hiding');
      splash.addEventListener('transitionend', function () {
        splash.classList.add('hidden');
      }, { once: true });
    });
  }

  // Toggle button
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (isPlaying) {
      pause();
    } else {
      audio.volume = 0.4;
      play();
    }
  });
})();

// === RSVP Form Handler (Supabase) ===
(function initForm() {
  const form = document.getElementById('rsvp-form');
  const toast = document.getElementById('rsvp-toast');
  const editBtn = document.getElementById('rsvp-edit-btn');

  if (!form || !toast) return;

  // Supabase init (anon key — safe with RLS)
  const SUPABASE_URL = 'https://rtpfaaurewtxtknuigyn.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ0cGZhYXVyZXd0eHRrbnVpZ3luIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUxMjQ3ODMsImV4cCI6MjA5MDcwMDc4M30.IW0AtI1C8P7dHJO8TXeMggqp9rLGLLE9hsb0Z9wpOqs';
  const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  const btn = form.querySelector('.rsvp-btn');
  let isEditing = false;

  // Check if already submitted — verify record still exists in DB
  const storedId = localStorage.getItem('rsvp_id');
  if (storedId) {
    form.style.display = 'none';
    toast.classList.add('show');

    supabase.from('rsvps').select('id').eq('id', storedId).single().then(function (res) {
      if (res.error || !res.data) {
        // Record was deleted — reset state
        localStorage.removeItem('rsvp_id');
        localStorage.removeItem('rsvp_data');
        toast.classList.remove('show');
        form.style.display = '';
      }
    });
  }

  // Edit button — reopen form with previous values
  if (editBtn) {
    editBtn.addEventListener('click', function () {
      isEditing = true;
      toast.classList.remove('show');
      form.style.display = '';

      // Fill form with stored data
      const data = JSON.parse(localStorage.getItem('rsvp_data') || '{}');
      if (data.guest_name) form.querySelector('#guest-name').value = data.guest_name;
      if (data.attendance) {
        const radio = form.querySelector('input[name="attendance"][value="' + data.attendance + '"]');
        if (radio) radio.checked = true;
      }
      if (data.wishes) form.querySelector('#wishes').value = data.wishes;

      btn.textContent = 'Жауапты жаңарту';
    });
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();

    const name = form.querySelector('#guest-name').value.trim();
    const attendance = form.querySelector('input[name="attendance"]:checked');
    const wishes = form.querySelector('#wishes').value.trim();

    if (!name || !attendance) return;

    btn.disabled = true;
    btn.textContent = 'Жіберілуде...';

    const payload = {
      guest_name: name,
      attendance: attendance.value,
      wishes: wishes || null,
    };

    let result;
    const currentId = localStorage.getItem('rsvp_id');
    if (isEditing && currentId) {
      result = await supabase.from('rsvps').update(payload).eq('id', currentId).select('id').single();
      // Row was deleted from DB — fall back to insert
      if (result.error || !result.data) {
        result = await supabase.from('rsvps').insert(payload).select('id').single();
      }
    } else {
      result = await supabase.from('rsvps').insert(payload).select('id').single();
    }

    if (result.error) {
      console.error('Supabase error:', result.error);
      btn.disabled = false;
      btn.textContent = isEditing ? 'Жауапты жаңарту' : 'Жауапты жіберемін';
      alert('Қате орын алды. Қайта көріңіз.');
      return;
    }

    // Always update stored id (covers both insert and fallback-insert)
    if (result.data) {
      localStorage.setItem('rsvp_id', result.data.id);
    }
    localStorage.setItem('rsvp_data', JSON.stringify(payload));

    isEditing = false;
    btn.disabled = false;
    btn.textContent = 'Жауапты жіберемін';
    form.style.display = 'none';
    toast.classList.add('show');
  });
})();
