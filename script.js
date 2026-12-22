// Free music comes from Audius (https://audius.org)
const AUDIUS = "https://api.audius.co/v1";
const APP_NAME = "MyMusicPlayer";
const GENRES = ["Electronic", "Pop", "Hip-Hop/Rap", "Rock", "Lo-Fi", "Acoustic"];

// Songs you add are saved in this browser (IndexedDB)
function songStore(mode, action) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("musicPlayer", 1);
    open.onupgradeneeded = () =>
      open.result.createObjectStore("songs", { keyPath: "id", autoIncrement: true });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("songs", mode);
      const req = action(tx.objectStore("songs"));
      tx.oncomplete = () => { db.close(); resolve(req.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

new Vue({
  el: "#app",
  data() {
    return {
      audio: null,
      circleLeft: null,
      barWidth: null,
      duration: null,
      currentTime: null,
      isTimerPlaying: false,
      tracks: [
        {
          name: "Mekanın Sahibi",
          artist: "Norm Ender",
          cover: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/img/1.jpg",
          source: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/mp3/1.mp3",
          url: "https://www.youtube.com/watch?v=z3wAjJXbYzA",
          favorited: false
        },
        {
          name: "Everybody Knows",
          artist: "Leonard Cohen",
          cover: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/img/2.jpg",
          source: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/mp3/2.mp3",
          url: "https://www.youtube.com/watch?v=Lin-a2lTelg",
          favorited: true
        },
        {
          name: "Extreme Ways",
          artist: "Moby",
          cover: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/img/3.jpg",
          source: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/mp3/3.mp3",
          url: "https://www.youtube.com/watch?v=ICjyAe9S54c",
          favorited: false
        },
        {
          name: "Butterflies",
          artist: "Sia",
          cover: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/img/4.jpg",
          source: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/mp3/4.mp3",
          url: "https://www.youtube.com/watch?v=kYgGwWYOd9Y",
          favorited: false
        },
        {
          name: "The Final Victory",
          artist: "Haggard",
          cover: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/img/5.jpg",
          source: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/mp3/5.mp3",
          url: "https://www.youtube.com/watch?v=0WlpALnQdN8",
          favorited: true
        },
        {
          name: "Genius ft. Sia, Diplo, Labrinth",
          artist: "LSD",
          cover: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/img/6.jpg",
          source: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/mp3/6.mp3",
          url: "https://www.youtube.com/watch?v=HhoATZ1Imtw",
          favorited: false
        },
        {
          name: "The Comeback Kid",
          artist: "Lindi Ortega",
          cover: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/img/7.jpg",
          source: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/mp3/7.mp3",
          url: "https://www.youtube.com/watch?v=me6aoX0wCV8",
          favorited: true
        },
        {
          name: "Overdose",
          artist: "Grandson",
          cover: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/img/8.jpg",
          source: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/mp3/8.mp3",
          url: "https://www.youtube.com/watch?v=00-Rl3Jlx-o",
          favorited: false
        },
        {
          name: "Rag'n'Bone Man",
          artist: "Human",
          cover: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/img/9.jpg",
          source: "https://raw.githubusercontent.com/muhammederdem/mini-player/master/mp3/9.mp3",
          url: "https://www.youtube.com/watch?v=L3wKzyIN1yk",
          favorited: false
        }
      ],
      currentTrack: null,
      currentTrackIndex: 0,
      transitionName: null,
      isLoading: false,
      message: "",
      onlineMode: false,
      failCount: 0
    };
  },
  methods: {
    async fetchRandomTracks() {
      const genre = GENRES[Math.floor(Math.random() * GENRES.length)];
      const res = await fetch(
        `${AUDIUS}/tracks/trending?genre=${encodeURIComponent(genre)}&time=month&app_name=${APP_NAME}`
      );
      if (!res.ok) throw new Error("Audius error " + res.status);
      const { data } = await res.json();
      const known = new Set(this.tracks.map(t => t.id));
      const list = data.filter(t => t.is_streamable !== false && !t.is_stream_gated && !known.has(t.id));
      // shuffle
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list.slice(0, 15).map(t => ({
        id: t.id,
        name: t.title,
        artist: t.user.name,
        cover: (t.artwork && t.artwork["480x480"]) || this.tracks[0].cover,
        source: `${AUDIUS}/tracks/${t.id}/stream?app_name=${APP_NAME}`,
        url: "https://audius.co" + t.permalink,
        favorited: false
      }));
    },
    async playRandomOnline() {
      if (this.isLoading) return;
      this.isLoading = true;
      this.message = "";
      try {
        const songs = await this.fetchRandomTracks();
        if (!songs.length) {
          this.message = "No new songs found. Tap again.";
          return;
        }
        const start = this.tracks.length;
        this.tracks.push(...songs);
        this.onlineMode = true;
        this.failCount = 0;
        this.transitionName = "scale-out";
        this.currentTrackIndex = start;
        this.currentTrack = this.tracks[start];
        this.isTimerPlaying = true;
        this.resetPlayer();
      } catch (e) {
        this.message = "Couldn't load songs. Check your internet and tap again.";
      } finally {
        this.isLoading = false;
      }
    },
    toTrack(id, file) {
      // "Artist - Title.mp3" fills both names
      const parts = file.name.replace(/\.[^.]+$/, "").split(" - ");
      return {
        id: "local-" + id,
        dbId: id,
        local: true,
        artist: parts.length > 1 ? parts.shift() : "My song",
        name: parts.join(" - "),
        cover: this.tracks[0].cover,
        source: URL.createObjectURL(file),
        url: null,
        favorited: false
      };
    },
    async addSongs(e) {
      const files = Array.from(e.target.files);
      e.target.value = "";
      if (!files.length) return;
      const start = this.tracks.length;
      let unsaved = false;
      for (const file of files) {
        let id = "temp-" + Date.now() + Math.random();
        try {
          id = await songStore("readwrite", s => s.add({ file, name: file.name }));
        } catch (err) {
          unsaved = true;
        }
        this.tracks.push(this.toTrack(id, file));
      }
      this.message = unsaved
        ? "Added, but couldn't save. They'll be gone after reload."
        : files.length + " song(s) added.";
      this.onlineMode = false;
      this.transitionName = "scale-out";
      this.currentTrackIndex = start;
      this.currentTrack = this.tracks[start];
      this.isTimerPlaying = true;
      this.resetPlayer();
    },
    async removeSong() {
      const song = this.currentTrack;
      try {
        await songStore("readwrite", s => s.delete(song.dbId));
      } catch (err) {
        this.message = "Couldn't remove the song.";
        return;
      }
      const i = this.tracks.indexOf(song);
      this.tracks.splice(i, 1);
      URL.revokeObjectURL(song.source);
      this.currentTrackIndex = i % this.tracks.length;
      this.currentTrack = this.tracks[this.currentTrackIndex];
      this.resetPlayer();
    },
    play() {
      if (this.audio.paused) {
        this.audio.play();
        this.isTimerPlaying = true;
      } else {
        this.audio.pause();
        this.isTimerPlaying = false;
      }
    },
    generateTime() {
      if (!isFinite(this.audio.duration)) return;
      let width = (100 / this.audio.duration) * this.audio.currentTime;
      this.barWidth = width + "%";
      this.circleLeft = width + "%";
      let durmin = Math.floor(this.audio.duration / 60);
      let dursec = Math.floor(this.audio.duration - durmin * 60);
      let curmin = Math.floor(this.audio.currentTime / 60);
      let cursec = Math.floor(this.audio.currentTime - curmin * 60);
      if (durmin < 10) {
        durmin = "0" + durmin;
      }
      if (dursec < 10) {
        dursec = "0" + dursec;
      }
      if (curmin < 10) {
        curmin = "0" + curmin;
      }
      if (cursec < 10) {
        cursec = "0" + cursec;
      }
      this.duration = durmin + ":" + dursec;
      this.currentTime = curmin + ":" + cursec;
    },
    updateBar(x) {
      let progress = this.$refs.progress;
      let maxduration = this.audio.duration;
      let position = x - progress.offsetLeft;
      let percentage = (100 * position) / progress.offsetWidth;
      if (percentage > 100) {
        percentage = 100;
      }
      if (percentage < 0) {
        percentage = 0;
      }
      this.barWidth = percentage + "%";
      this.circleLeft = percentage + "%";
      this.audio.currentTime = (maxduration * percentage) / 100;
      this.audio.play();
    },
    clickProgress(e) {
      this.isTimerPlaying = true;
      this.audio.pause();
      this.updateBar(e.pageX);
    },
    prevTrack() {
      this.transitionName = "scale-in";
      this.isShowCover = false;
      if (this.currentTrackIndex > 0) {
        this.currentTrackIndex--;
      } else {
        this.currentTrackIndex = this.tracks.length - 1;
      }
      this.currentTrack = this.tracks[this.currentTrackIndex];
      this.resetPlayer();
    },
    async nextTrack() {
      // at the end of the list in online mode, fetch more songs
      if (this.onlineMode && this.currentTrackIndex === this.tracks.length - 1) {
        if (this.isLoading) return;
        this.isLoading = true;
        try {
          this.tracks.push(...(await this.fetchRandomTracks()));
        } catch (e) {
          this.message = "Couldn't load more songs.";
        } finally {
          this.isLoading = false;
        }
      }
      this.transitionName = "scale-out";
      this.isShowCover = false;
      if (this.currentTrackIndex < this.tracks.length - 1) {
        this.currentTrackIndex++;
      } else {
        this.currentTrackIndex = 0;
      }
      this.currentTrack = this.tracks[this.currentTrackIndex];
      this.resetPlayer();
    },
    resetPlayer() {
      this.barWidth = 0;
      this.circleLeft = 0;
      this.audio.currentTime = 0;
      this.audio.src = this.currentTrack.source;
      setTimeout(() => {
        if (this.isTimerPlaying) {
          this.audio.play();
        } else {
          this.audio.pause();
        }
      }, 300);
    },
    favorite() {
      this.tracks[this.currentTrackIndex].favorited = !this.tracks[
        this.currentTrackIndex
      ].favorited;
    }
  },
  created() {
    let vm = this;
    this.currentTrack = this.tracks[0];
    this.audio = new Audio();
    this.audio.src = this.currentTrack.source;
    this.audio.ontimeupdate = function () {
      vm.generateTime();
    };
    this.audio.onloadedmetadata = function () {
      vm.generateTime();
    };
    this.audio.onended = function () {
      vm.isTimerPlaying = true;
      vm.nextTrack();
    };
    this.audio.onplaying = function () {
      vm.failCount = 0;
    };
    // skip songs that fail to load (stop after 3 in a row)
    this.audio.onerror = function () {
      if (vm.onlineMode && vm.isTimerPlaying && ++vm.failCount <= 3) {
        vm.nextTrack();
      }
    };

    // load the songs you added earlier
    songStore("readonly", s => s.getAll())
      .then(saved => saved.forEach(s => vm.tracks.push(vm.toTrack(s.id, s.file))))
      .catch(() => {});

    // this is optional (for preload covers)
    for (let index = 0; index < this.tracks.length; index++) {
      const element = this.tracks[index];
      let link = document.createElement('link');
      link.rel = "prefetch";
      link.href = element.cover;
      link.as = "image"
      document.head.appendChild(link)
    }
  }
});