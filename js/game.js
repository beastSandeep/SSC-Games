document.addEventListener("alpine:init", () => {
  console.log("Alpine init started");
  Alpine.data("mathGame", () => ({
    screen: "setup", // setup, game, result
    numQuestions: 10,
    customNumQuestions: "",
    difficulty: "medium",
    ranges: {
      tables: { min: 2, max: 30 },
      squares: { min: 1, max: 50 },
      cubes: { min: 1, max: 25 },
    },
    difficultySettings: {
      easy: { time: 25, complexity: "basic" },
      medium: { time: 15, complexity: "standard" },
      hard: { time: 8, complexity: "extreme" },
    },
    currentQuestionIndex: 0,
    questions: [],
    currentAnswer: "",
    score: 0,
    history: (() => {
      try {
        return JSON.parse(localStorage.getItem("mathGameHistory") || "[]");
      } catch (e) {
        console.error("Failed to parse history", e);
        return [];
      }
    })(),
    feedback: null, // 'correct', 'incorrect'
    correctAnswerText: "",
    timerDuration: 15,
    timeLeft: 0,
    timerInterval: null,
    showHelp: false,
    showStudyMaterial: false,
    studyTab: 'tables',
    devMode: false,
    isDevSession: false,
    isMuted: false,
    audioAssets: {
      success: new Audio("audio/success.mp3"),
      error: new Audio("audio/error.mp3"),
      click: new Audio("audio/ui-interaction.mp3"),
      start: new Audio("audio/game-start.mp3"),
    },
    allQuestionTypes: [
      "table_fwd",
      "table_rev",
      "square_fwd",
      "square_rev",
      "cube_fwd",
      "cube_rev",
      "multi_fact",
      "complex",
      "tens_digit",
      "digital_root",
      "property_check",
      "proximity",
    ],

    init() {
      window.addEventListener("keydown", (e) => {
        if (e.shiftKey && e.key.toLowerCase() === "d") {
          this.devMode = !this.devMode;
        }
        if (e.key === "." && this.isDevSession && this.screen === "game") {
          this.skipQuestion();
        }
      });
    },

    playSound(type) {
      if (this.isMuted || !this.audioAssets[type]) return;
      const sound = this.audioAssets[type];
      sound.currentTime = 0;
      sound
        .play()
        .catch((e) =>
          console.log(
            "Audio play blocked by browser policy until interaction.",
          ),
        );
    },

    startGame(forceType = null) {
      this.playSound("start");
      const count =
        this.numQuestions === "custom"
          ? parseInt(this.customNumQuestions) || 10
          : this.numQuestions;
      this.timerDuration = this.difficultySettings[this.difficulty].time;
      this.isDevSession = !!forceType || this.devMode;

      if (forceType) {
        this.questions = [];
        for (let i = 0; i < count; i++) {
          this.questions.push(this.randomQuestion(forceType));
        }
      } else {
        this.questions = this.generateQuestions(count);
      }

      this.currentQuestionIndex = 0;
      this.score = 0;
      this.screen = "game";
      this.feedback = null;
      this.currentAnswer = "";
      this.startTimer();
      this.$nextTick(() => {
        this.focusInput();
      });
    },

    skipQuestion() {
      if (this.feedback) return;
      this.stopTimer();
      const q = this.questions[this.currentQuestionIndex];
      q.userAnswer = "Skipped";
      q.isCorrect = false;
      this.nextQuestion();
    },

    generateQuestions(count) {
      let qs = [];
      let seen = new Set();
      let attempts = 0;
      const maxAttempts = count * 20;

      while (qs.length < count && attempts < maxAttempts) {
        let q = this.randomQuestion();
        if (!seen.has(q.text)) {
          seen.add(q.text);
          qs.push(q);
        }
        attempts++;
      }
      return qs;
    },

    parseInput(input) {
      input = input.toLowerCase().trim();
      if (input === "y" || input === "yes")
        return { type: "bool", value: true };
      if (input === "n" || input === "no")
        return { type: "bool", value: false };

      let m;
      if (/^\d+$/.test(input))
        return { type: "number", value: parseInt(input) };
      if ((m = input.match(/^(\d+)\s*(?:\*|x|\s+)\s*(\d+)$/)))
        return {
          type: "mult",
          a: parseInt(m[1]),
          b: parseInt(m[2]),
          value: parseInt(m[1]) * parseInt(m[2]),
        };
      if ((m = input.match(/^(\d+)\s*(?:s|square|sq|\^2|²)$/)))
        return {
          type: "square",
          a: parseInt(m[1]),
          value: parseInt(m[1]) ** 2,
        };
      if ((m = input.match(/^(\d+)\s*(?:c|cube|cb|\^3|³)$/)))
        return { type: "cube", a: parseInt(m[1]), value: parseInt(m[1]) ** 3 };
      return null;
    },

    randomQuestion(forceType = null) {
      const complexity = this.difficultySettings[this.difficulty].complexity;
      let types = [
        "table_fwd",
        "table_rev",
        "square_fwd",
        "square_rev",
        "cube_fwd",
        "cube_rev",
        "multi_fact",
      ];
      if (complexity !== "basic")
        types.push(
          "complex",
          "tens_digit",
          "digital_root",
          "property_check",
          "proximity",
        );

      const type = forceType || types[Math.floor(Math.random() * types.length)];
      let a, b, c, val, text, validate, correctExample;

      const getRand = (min, max) =>
        Math.floor(Math.random() * (max - min + 1)) + parseInt(min);
      const getDigitalRoot = (n) => ((n - 1) % 9) + 1;

      switch (type) {
        case "tens_digit":
          a = getRand(this.ranges.squares.min, this.ranges.squares.max);
          val = Math.floor((a * a) / 10) % 10;
          text = `Tens digit of ${a}²?`;
          correctExample = `${val}`;
          validate = (input) => {
            let p = this.parseInput(input);
            return p && p.type === "number" && p.value === val;
          };
          break;
        case "digital_root":
          a = getRand(this.ranges.tables.min, this.ranges.tables.max);
          b = getRand(2, 12);
          val = getDigitalRoot(a * b);
          text = `Digital root of (${a} x ${b})?`;
          correctExample = `${val}`;
          validate = (input) => {
            let p = this.parseInput(input);
            return p && p.type === "number" && p.value === val;
          };
          break;
        case "property_check":
          a = getRand(100, 1000);
          let lastDigit = a % 10;
          let dr = getDigitalRoot(a);
          let canBe =
            [0, 1, 4, 5, 6, 9].includes(lastDigit) && [1, 4, 7, 9].includes(dr);
          text = `Can ${a} be a perfect square? (y/n)`;
          correctExample = canBe ? "y" : "n";
          validate = (input) => {
            let p = this.parseInput(input);
            return p && p.type === "bool" && p.value === canBe;
          };
          break;
        case "proximity":
          a = getRand(20, 500);
          let root = Math.round(Math.sqrt(a));
          val = root * root;
          text = `Nearest perfect square to ${a}?`;
          correctExample = `${val}`;
          validate = (input) => {
            let p = this.parseInput(input);
            return p && p.type === "number" && p.value === val;
          };
          break;
        case "complex":
          a = getRand(this.ranges.tables.min, 30);
          b = getRand(2, 10);
          c = getRand(2, 5);
          let res = a * b + c * c;
          text = `Value of (${a}x${b}) + ${c}²?`;
          correctExample = `${res}`;
          validate = (input) => {
            let p = this.parseInput(input);
            return p && p.type === "number" && p.value === res;
          };
          break;
        case "multi_fact":
          const specialValues = [
            64, 16, 81, 100, 144, 256, 216, 125, 27, 8, 4, 36, 49,
          ];
          val = specialValues[Math.floor(Math.random() * specialValues.length)];
          text = `How can you represent ${val}?`;
          correctExample =
            val === 64 ? "8sq, 4cb, or 16x4" : "Try sq, cb, or factors";
          validate = (input) => {
            let p = this.parseInput(input);
            return p && p.value === val && p.type !== "number";
          };
          break;
        case "table_fwd":
          a = getRand(this.ranges.tables.min, this.ranges.tables.max);
          b = complexity === "basic" ? getRand(2, 5) : getRand(2, 12);
          text = `What is ${a} x ${b}?`;
          correctExample = `${a * b}`;
          validate = (input) => {
            let p = this.parseInput(input);
            return p && p.value === a * b && p.type === "number";
          };
          break;
        case "table_rev":
          a = getRand(this.ranges.tables.min, this.ranges.tables.max);
          b = getRand(2, 10);
          val = a * b;
          text = `Factors of ${val}?`;
          correctExample = `${a}x${b}`;
          validate = (input) => {
            let p = this.parseInput(input);
            return p && p.value === val && p.type !== "number";
          };
          break;
        case "square_fwd":
          a = getRand(this.ranges.squares.min, this.ranges.squares.max);
          text = `Square of ${a}?`;
          correctExample = `${a * a}`;
          validate = (input) => {
            let p = this.parseInput(input);
            return p && p.value === a * a && p.type === "number";
          };
          break;
        case "square_rev":
          a = getRand(this.ranges.squares.min, this.ranges.squares.max);
          val = a * a;
          text = `√${val} = ?`;
          correctExample = `${a}`;
          validate = (input) => {
            let p = this.parseInput(input);
            return (
              p &&
              p.value === a &&
              (p.type === "number" || (p.type === "square" && p.a === a))
            );
          };
          break;
        case "cube_fwd":
          a = getRand(this.ranges.cubes.min, this.ranges.cubes.max);
          text = `Cube of ${a}?`;
          correctExample = `${a * a * a}`;
          validate = (input) => {
            let p = this.parseInput(input);
            return p && p.value === a * a * a && p.type === "number";
          };
          break;
        case "cube_rev":
          a = getRand(this.ranges.cubes.min, this.ranges.cubes.max);
          val = a * a * a;
          text = `∛${val} = ?`;
          correctExample = `${a}`;
          validate = (input) => {
            let p = this.parseInput(input);
            return (
              p &&
              p.value === a &&
              (p.type === "number" || (p.type === "cube" && p.a === a))
            );
          };
          break;
        default:
          return this.randomQuestion();
      }

      return {
        text,
        type,
        validate,
        correctExample,
        userAnswer: "",
        isCorrect: false,
      };
    },

    submitAnswer() {
      if (this.feedback) return;
      this.stopTimer();

      const q = this.questions[this.currentQuestionIndex];
      const isCorrect = q.validate(this.currentAnswer);

      this.feedback = isCorrect ? "correct" : "incorrect";
      this.correctAnswerText = q.correctExample;

      this.playSound(isCorrect ? "success" : "error");

      if (isCorrect) this.score++;

      q.userAnswer = this.currentAnswer || "(none)";
      q.isCorrect = isCorrect;

      setTimeout(() => {
        this.nextQuestion();
      }, 1500);
    },

    nextQuestion() {
      this.feedback = null;
      this.currentAnswer = "";
      this.currentQuestionIndex++;
      if (this.currentQuestionIndex >= this.questions.length) {
        this.endGame();
      } else {
        this.startTimer();
        this.$nextTick(() => {
          this.focusInput();
        });
      }
    },

    startTimer() {
      this.stopTimer();
      this.timeLeft = this.timerDuration;
      this.timerInterval = setInterval(() => {
        this.timeLeft--;
        if (this.timeLeft <= 0) {
          this.handleTimeout();
        }
      }, 1000);
    },

    stopTimer() {
      if (this.timerInterval) clearInterval(this.timerInterval);
    },

    handleTimeout() {
      this.stopTimer();
      this.playSound("error");
      const q = this.questions[this.currentQuestionIndex];
      this.feedback = "incorrect";
      this.correctAnswerText = q.correctExample + " (Time out!)";
      q.userAnswer = "Timed Out";
      q.isCorrect = false;

      setTimeout(() => {
        this.nextQuestion();
      }, 2000);
    },

    endGame() {
      this.stopTimer();
      this.screen = "result";

      if (!this.isDevSession) {
        this.history.unshift({
          date: new Date().toLocaleString(),
          score: this.score,
          total: this.questions.length,
        });
        if (this.history.length > 10) this.history = this.history.slice(0, 10);
        localStorage.setItem("mathGameHistory", JSON.stringify(this.history));
      }
    },

    exitGame() {
      this.playSound("click");
      this.stopTimer();
      this.screen = "setup";
      this.questions = [];
    },

    focusInput() {
      const input = document.getElementById("answerInput");
      if (input) input.focus();
    },
  }));
});
