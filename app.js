// Telegram Mini App - Информатика 7-8 класс
// Основная логика приложения

class InformaticsApp
{
    constructor()
    {
        this.currentScreen = 'home';
        this.currentTopic = null;
        this.currentQuestionIndex = 0;
        this.questions = [];
        this.score = 0;
        this.correctAnswers = 0;
        this.timer = null;
        this.timeLeft = 30;
        this.isAnswered = false;
        this.isLearningMode = false;
        this.theoryIndex = 0;
        this.hintUsed = false;

        // Загрузка статистики из localStorage
        this.stats = this.loadStats();

        // Инициализация Telegram Web App
        this.initTelegram();

        // Инициализация UI
        this.initUI();
        this.updateStatsDisplay();
        this.renderTopics();
        this.updateAchievements();
    }

    // Инициализация Telegram Web App API
    initTelegram()
    {
        if (window.Telegram && window.Telegram.WebApp)
        {
            this.tg = window.Telegram.WebApp;
            this.tg.ready();
            this.tg.expand();

            document.documentElement.style.setProperty('--tg-theme-bg-color',
                this.tg.themeParams.bg_color || '#0f0f1a');

            this.tg.BackButton.onClick(() => this.goBack());
        }
    }

    // Загрузка статистики
    loadStats()
    {
        const saved = localStorage.getItem('informaticsStats');
        return saved ? JSON.parse(saved) : {
            totalTests: 0,
            totalCorrect: 0,
            totalQuestions: 0,
            bestScores: {},
            achievements: [],
            theoryRead: [],
            testHistory: [],      // История тестов
            dailyProgress: {},    // Прогресс по дням
            questionStats: {}     // Статистика по вопросам
        };
    }

    // Сохранение статистики
    saveStats()
    {
        localStorage.setItem('informaticsStats', JSON.stringify(this.stats));
    }

    // Инициализация UI элементов
    initUI()
    {
        // Screens
        this.screens = {
            home: document.getElementById('homeScreen'),
            analytics: document.getElementById('analyticsScreen'),
            topicMenu: document.getElementById('topicMenuScreen'),
            theory: document.getElementById('theoryScreen'),
            quiz: document.getElementById('quizScreen'),
            results: document.getElementById('resultsScreen')
        };

        // Elements
        this.elements = {
            topicsGrid: document.getElementById('topicsGrid'),
            // Analytics
            progressChart: document.getElementById('progressChart'),
            weakTopics: document.getElementById('weakTopics'),
            testHistory: document.getElementById('testHistory'),
            // Topic Menu
            topicMenuName: document.getElementById('topicMenuName'),
            topicMenuIcon: document.getElementById('topicMenuIcon'),
            // Theory
            theoryTopicName: document.getElementById('theoryTopicName'),
            theoryProgress: document.getElementById('theoryProgress'),
            theoryContent: document.getElementById('theoryContent'),
            // Quiz
            quizTopicName: document.getElementById('quizTopicName'),
            timerDisplay: document.getElementById('timerDisplay'),
            progressText: document.getElementById('progressText'),
            progressFill: document.getElementById('progressFill'),
            questionNumber: document.getElementById('questionNumber'),
            questionText: document.getElementById('questionText'),
            answersContainer: document.getElementById('answersContainer'),
            learningModeBadge: document.getElementById('learningModeBadge'),
            explanationCard: document.getElementById('explanationCard'),
            explanationText: document.getElementById('explanationText'),
            hintBtn: document.getElementById('hintBtn'),
            // Results
            resultsIcon: document.getElementById('resultsIcon'),
            resultsTitle: document.getElementById('resultsTitle'),
            resultsSubtitle: document.getElementById('resultsSubtitle'),
            scoreValue: document.getElementById('scoreValue'),
            scoreCircle: document.getElementById('scoreCircle'),
            correctCount: document.getElementById('correctCount'),
            wrongCount: document.getElementById('wrongCount'),
            totalTests: document.getElementById('totalTests'),
            totalScore: document.getElementById('totalScore'),
            accuracy: document.getElementById('accuracy')
        };

        // Event listeners
        document.getElementById('backBtn').addEventListener('click', () => this.goBack());
        document.getElementById('retryBtn').addEventListener('click', () => this.retryQuiz());
        document.getElementById('homeBtn').addEventListener('click', () => this.showScreen('home'));

        // Analytics
        document.getElementById('analyticsBackBtn').addEventListener('click', () => this.showScreen('home'));

        // Topic Menu
        document.getElementById('topicMenuBackBtn').addEventListener('click', () => this.showScreen('home'));
        document.getElementById('theoryCard').addEventListener('click', () => this.startTheory());
        document.getElementById('practiceCard').addEventListener('click', () => this.startQuiz(this.currentTopic, true));
        document.getElementById('testCard').addEventListener('click', () => this.startQuiz(this.currentTopic, false));

        // Theory
        document.getElementById('theoryBackBtn').addEventListener('click', () => this.showScreen('topicMenu'));
        document.getElementById('theoryPrevBtn').addEventListener('click', () => this.prevTheorySection());
        document.getElementById('theoryNextBtn').addEventListener('click', () => this.nextTheorySection());

        // Quiz
        document.getElementById('nextQuestionBtn').addEventListener('click', () => this.nextQuestion());
        document.getElementById('hintBtn').addEventListener('click', () => this.showHint());
    }

    // Отображение экрана
    showScreen(screenName)
    {
        Object.values(this.screens).forEach(screen => screen.classList.remove('active'));
        this.screens[screenName].classList.add('active');
        this.currentScreen = screenName;

        // Рендерим аналитику при открытии
        if (screenName === 'analytics')
        {
            this.renderAnalytics();
        }

        if (this.tg)
        {
            if (screenName === 'home')
            {
                this.tg.BackButton.hide();
            } else
            {
                this.tg.BackButton.show();
            }
        }
    }

    // Назад
    goBack()
    {
        if (this.currentScreen === 'quiz')
        {
            this.stopTimer();
            this.showScreen('topicMenu');
        } else if (this.currentScreen === 'results')
        {
            this.showScreen('home');
        } else if (this.currentScreen === 'theory')
        {
            this.showScreen('topicMenu');
        } else if (this.currentScreen === 'topicMenu')
        {
            this.showScreen('home');
        } else if (this.currentScreen === 'analytics')
        {
            this.showScreen('home');
        }
    }

    // ==================== АНАЛИТИКА ====================

    renderAnalytics()
    {
        this.renderProgressChart();
        this.renderWeakTopics();
        this.renderTestHistory();
    }

    // Рендер графика прогресса
    renderProgressChart()
    {
        const days = this.getLast7Days();

        if (Object.keys(this.stats.dailyProgress).length === 0)
        {
            this.elements.progressChart.innerHTML = `
                <div class="chart-empty-message">
                    📊 Пройдите несколько тестов,<br>чтобы увидеть прогресс
                </div>
            `;
            return;
        }

        // Находим максимальное значение для масштабирования
        const maxValue = Math.max(...days.map(d => this.stats.dailyProgress[d.key]?.correct || 0), 1);

        const barsHtml = days.map(day =>
        {
            const data = this.stats.dailyProgress[day.key] || { correct: 0, total: 0 };
            const height = data.correct > 0 ? Math.max((data.correct / maxValue) * 80, 10) : 4;
            const isEmpty = data.total === 0;

            return `
                <div class="chart-bar-container">
                    <div class="chart-value">${isEmpty ? '' : data.correct}</div>
                    <div class="chart-bar ${isEmpty ? 'empty' : ''}" style="height: ${height}px;"></div>
                    <div class="chart-label">${day.label}</div>
                </div>
            `;
        }).join('');

        this.elements.progressChart.innerHTML = barsHtml;
    }

    // Получить последние 7 дней
    getLast7Days()
    {
        const days = [];
        const dayNames = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

        for (let i = 6; i >= 0; i--)
        {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const key = date.toISOString().split('T')[0];
            const label = i === 0 ? 'Сег' : dayNames[date.getDay()];
            days.push({ key, label });
        }

        return days;
    }

    // Рендер слабых тем
    renderWeakTopics()
    {
        const topicStats = [];

        Object.entries(questionsData).forEach(([key, topic]) =>
        {
            const stats = this.stats.questionStats[key];
            if (stats && stats.total > 0)
            {
                const accuracy = Math.round((stats.correct / stats.total) * 100);
                topicStats.push({
                    key,
                    name: topic.name,
                    icon: topic.icon,
                    accuracy,
                    correct: stats.correct,
                    total: stats.total
                });
            }
        });

        if (topicStats.length === 0)
        {
            this.elements.weakTopics.innerHTML = `
                <div class="chart-empty-message">
                    Пройдите тесты, чтобы увидеть статистику по темам
                </div>
            `;
            return;
        }

        // Сортируем по точности (от худшего к лучшему)
        topicStats.sort((a, b) => a.accuracy - b.accuracy);

        const html = topicStats.map(topic =>
        {
            const isGood = topic.accuracy >= 70;
            return `
                <div class="weak-topic-card ${isGood ? 'weak-topic-good' : ''}">
                    <div class="weak-topic-icon">${topic.icon}</div>
                    <div class="weak-topic-info">
                        <div class="weak-topic-name">${topic.name}</div>
                        <div class="weak-topic-stats">${topic.correct} из ${topic.total} правильных</div>
                    </div>
                    <div class="weak-topic-percent">${topic.accuracy}%</div>
                </div>
            `;
        }).join('');

        this.elements.weakTopics.innerHTML = html;
    }

    // Рендер истории тестов
    renderTestHistory()
    {
        if (!this.stats.testHistory || this.stats.testHistory.length === 0)
        {
            this.elements.testHistory.innerHTML = `
                <div class="no-history">📋 История пуста</div>
            `;
            return;
        }

        // Показываем последние 10 тестов
        const recentTests = this.stats.testHistory.slice(-10).reverse();

        const html = recentTests.map(test =>
        {
            const topic = questionsData[test.topic];
            const scoreClass = test.percentage >= 70 ? 'good' : (test.percentage >= 50 ? 'medium' : 'bad');
            const date = new Date(test.date);
            const dateStr = this.formatDate(date);

            return `
                <div class="history-item">
                    <div class="history-icon">${topic?.icon || '📝'}</div>
                    <div class="history-info">
                        <div class="history-topic">${topic?.name || 'Тест'}</div>
                        <div class="history-date">${dateStr}</div>
                    </div>
                    <div class="history-score ${scoreClass}">${test.percentage}%</div>
                </div>
            `;
        }).join('');

        this.elements.testHistory.innerHTML = html;
    }

    // Форматирование даты
    formatDate(date)
    {
        const now = new Date();
        const diff = now - date;
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));

        if (days === 0)
        {
            const hours = date.getHours().toString().padStart(2, '0');
            const mins = date.getMinutes().toString().padStart(2, '0');
            return `Сегодня, ${hours}:${mins}`;
        } else if (days === 1)
        {
            return 'Вчера';
        } else if (days < 7)
        {
            return `${days} дн. назад`;
        } else
        {
            return date.toLocaleDateString('ru-RU');
        }
    }

    // ==================== ТЕМЫ И ТЕОРИЯ ====================

    renderTopics()
    {
        const topicsHtml = Object.entries(questionsData).map(([key, topic]) =>
        {
            const bestScore = this.stats.bestScores[key] || 0;
            const progress = Math.min(bestScore, 100);

            return `
                <div class="topic-card" onclick="app.openTopicMenu('${key}')">
                    <div class="topic-icon">${topic.icon}</div>
                    <div class="topic-info">
                        <div class="topic-name">${topic.name}</div>
                        <div class="topic-desc">${topic.description}</div>
                        <div class="topic-progress">
                            <div class="topic-progress-bar" style="width: ${progress}%"></div>
                        </div>
                    </div>
                    <div class="topic-arrow">→</div>
                </div>
            `;
        }).join('');

        this.elements.topicsGrid.innerHTML = topicsHtml;
    }

    openTopicMenu(topicKey)
    {
        this.currentTopic = topicKey;
        const topic = questionsData[topicKey];

        this.elements.topicMenuName.textContent = topic.name;
        this.elements.topicMenuIcon.textContent = topic.icon;

        this.showScreen('topicMenu');

        if (this.tg)
        {
            this.tg.HapticFeedback.impactOccurred('light');
        }
    }

    startTheory()
    {
        this.theoryIndex = 0;
        this.renderTheory();
        this.showScreen('theory');
    }

    renderTheory()
    {
        const theory = theoryData[this.currentTopic];
        const totalSections = theory.sections.length;

        this.elements.theoryTopicName.textContent = theory.title;
        this.elements.theoryProgress.textContent = `${this.theoryIndex + 1}/${totalSections}`;

        if (this.theoryIndex === totalSections - 1)
        {
            const section = theory.sections[this.theoryIndex];
            let html = `
                <div class="theory-section">
                    <h3 class="theory-subtitle">${section.subtitle}</h3>
                    <div class="theory-text">${section.content}</div>
                    ${section.example ? `<div class="theory-example">${section.example}</div>` : ''}
                </div>
            `;

            if (theory.tips && theory.tips.length > 0)
            {
                html += `
                    <div class="theory-tips">
                        <div class="theory-tips-title">💡 Советы</div>
                        ${theory.tips.map(tip => `<div class="theory-tip">${tip}</div>`).join('')}
                    </div>
                `;
            }

            this.elements.theoryContent.innerHTML = html;
        } else
        {
            const section = theory.sections[this.theoryIndex];
            this.elements.theoryContent.innerHTML = `
                <div class="theory-section">
                    <h3 class="theory-subtitle">${section.subtitle}</h3>
                    <div class="theory-text">${section.content}</div>
                    ${section.example ? `<div class="theory-example">${section.example}</div>` : ''}
                </div>
            `;
        }

        document.getElementById('theoryPrevBtn').style.visibility =
            this.theoryIndex === 0 ? 'hidden' : 'visible';

        const nextBtn = document.getElementById('theoryNextBtn');
        nextBtn.textContent = this.theoryIndex === totalSections - 1 ? '✓ Завершить' : 'Далее →';
    }

    prevTheorySection()
    {
        if (this.theoryIndex > 0)
        {
            this.theoryIndex--;
            this.renderTheory();
        }
    }

    nextTheorySection()
    {
        const theory = theoryData[this.currentTopic];
        if (this.theoryIndex < theory.sections.length - 1)
        {
            this.theoryIndex++;
            this.renderTheory();
        } else
        {
            if (!this.stats.theoryRead.includes(this.currentTopic))
            {
                this.stats.theoryRead.push(this.currentTopic);
                this.saveStats();
                this.showToast('📖 Теория изучена!', 'success');
            }
            this.showScreen('topicMenu');
        }
    }

    // ==================== СТАТИСТИКА ====================

    updateStatsDisplay()
    {
        this.elements.totalTests.textContent = this.stats.totalTests;

        const totalScore = this.stats.totalCorrect * 10;
        this.elements.totalScore.textContent = totalScore;

        const accuracy = this.stats.totalQuestions > 0
            ? Math.round((this.stats.totalCorrect / this.stats.totalQuestions) * 100)
            : 0;
        this.elements.accuracy.textContent = accuracy + '%';
    }

    // ==================== ТЕСТ ====================

    startQuiz(topicKey, learningMode = false)
    {
        this.currentTopic = topicKey;
        this.isLearningMode = learningMode;
        const topic = questionsData[topicKey];

        this.questions = this.shuffleArray([...topic.questions]).slice(0, 10);
        this.currentQuestionIndex = 0;
        this.score = 0;
        this.correctAnswers = 0;

        this.elements.quizTopicName.textContent = topic.name;

        this.elements.learningModeBadge.style.display = learningMode ? 'block' : 'none';
        this.elements.timerDisplay.style.display = learningMode ? 'none' : 'flex';

        this.showScreen('quiz');
        this.showQuestion();

        if (this.tg)
        {
            this.tg.HapticFeedback.impactOccurred('medium');
        }
    }

    showQuestion()
    {
        const question = this.questions[this.currentQuestionIndex];
        this.isAnswered = false;
        this.hintUsed = false;

        this.elements.explanationCard.style.display = 'none';
        this.elements.hintBtn.style.display = this.isLearningMode ? 'block' : 'none';
        this.elements.hintBtn.disabled = false;

        const existingHint = document.querySelector('.hint-toast');
        if (existingHint) existingHint.remove();

        const progress = ((this.currentQuestionIndex) / this.questions.length) * 100;
        this.elements.progressText.textContent = `Вопрос ${this.currentQuestionIndex + 1} из ${this.questions.length}`;
        this.elements.progressFill.style.width = `${progress}%`;

        this.elements.questionNumber.textContent = `Вопрос ${this.currentQuestionIndex + 1}`;
        this.elements.questionText.textContent = question.question;

        const letters = ['A', 'B', 'C', 'D'];
        const answersHtml = question.options.map((option, index) => `
            <button class="answer-btn" onclick="app.selectAnswer(${index})">
                <span class="answer-letter">${letters[index]}</span>
                <span class="answer-text">${option}</span>
            </button>
        `).join('');

        this.elements.answersContainer.innerHTML = answersHtml;

        if (!this.isLearningMode)
        {
            this.startTimer();
        }
    }

    showHint()
    {
        if (this.hintUsed || this.isAnswered) return;
        this.hintUsed = true;
        this.elements.hintBtn.disabled = true;

        const question = this.questions[this.currentQuestionIndex];
        const correctIndex = question.correct;
        const wrongIndices = [0, 1, 2, 3].filter(i => i !== correctIndex);

        const indicesToHide = this.shuffleArray(wrongIndices).slice(0, 2);
        const buttons = this.elements.answersContainer.querySelectorAll('.answer-btn');

        indicesToHide.forEach(index =>
        {
            buttons[index].style.opacity = '0.3';
            buttons[index].disabled = true;
        });

        const hintToast = document.createElement('div');
        hintToast.className = 'hint-toast';
        hintToast.innerHTML = `
            <div class="hint-toast-title">💡 Подсказка</div>
            <div class="hint-toast-text">Два неверных варианта скрыты!</div>
        `;
        this.elements.hintBtn.after(hintToast);

        if (this.tg)
        {
            this.tg.HapticFeedback.impactOccurred('light');
        }
    }

    startTimer()
    {
        this.timeLeft = 30;
        this.updateTimerDisplay();

        this.timer = setInterval(() =>
        {
            this.timeLeft--;
            this.updateTimerDisplay();

            if (this.timeLeft <= 0)
            {
                this.timeUp();
            }
        }, 1000);
    }

    updateTimerDisplay()
    {
        const timerEl = this.elements.timerDisplay;
        timerEl.textContent = `⏱ ${this.timeLeft}с`;

        timerEl.classList.remove('timer-warning', 'timer-danger');
        if (this.timeLeft <= 5)
        {
            timerEl.classList.add('timer-danger');
        } else if (this.timeLeft <= 10)
        {
            timerEl.classList.add('timer-warning');
        }
    }

    stopTimer()
    {
        if (this.timer)
        {
            clearInterval(this.timer);
            this.timer = null;
        }
    }

    timeUp()
    {
        this.stopTimer();
        if (!this.isAnswered)
        {
            this.selectAnswer(-1);
        }
    }

    selectAnswer(index)
    {
        if (this.isAnswered) return;
        this.isAnswered = true;
        this.stopTimer();

        const question = this.questions[this.currentQuestionIndex];
        const buttons = this.elements.answersContainer.querySelectorAll('.answer-btn');

        buttons.forEach(btn => btn.disabled = true);
        this.elements.hintBtn.style.display = 'none';

        buttons[question.correct].classList.add('correct');

        const isCorrect = index === question.correct;

        // Обновляем статистику по вопросам
        if (!this.stats.questionStats[this.currentTopic])
        {
            this.stats.questionStats[this.currentTopic] = { correct: 0, total: 0 };
        }
        this.stats.questionStats[this.currentTopic].total++;

        if (isCorrect)
        {
            this.score += 10;
            this.correctAnswers++;
            this.stats.questionStats[this.currentTopic].correct++;
            this.showToast('✓ Правильно! +10 очков', 'success');

            if (this.tg)
            {
                this.tg.HapticFeedback.notificationOccurred('success');
            }
        } else if (index >= 0)
        {
            buttons[index].classList.add('wrong');
            this.showToast('✗ Неправильно', 'error');

            if (this.tg)
            {
                this.tg.HapticFeedback.notificationOccurred('error');
            }
        } else
        {
            this.showToast('⏱ Время вышло!', 'error');
        }

        if (this.isLearningMode)
        {
            this.elements.explanationText.textContent = question.explanation || 'Объяснение отсутствует';
            this.elements.explanationCard.style.display = 'block';
        } else
        {
            setTimeout(() => this.nextQuestion(), 1500);
        }
    }

    nextQuestion()
    {
        this.currentQuestionIndex++;

        if (this.currentQuestionIndex < this.questions.length)
        {
            this.showQuestion();
        } else
        {
            this.showResults();
        }
    }

    // ==================== РЕЗУЛЬТАТЫ ====================

    showResults()
    {
        const totalQuestions = this.questions.length;
        const percentage = Math.round((this.correctAnswers / totalQuestions) * 100);

        // Обновляем общую статистику
        this.stats.totalTests++;
        this.stats.totalCorrect += this.correctAnswers;
        this.stats.totalQuestions += totalQuestions;

        // Обновляем лучший результат
        if (!this.stats.bestScores[this.currentTopic] ||
            percentage > this.stats.bestScores[this.currentTopic])
        {
            this.stats.bestScores[this.currentTopic] = percentage;
        }

        // Добавляем в историю тестов
        this.stats.testHistory.push({
            topic: this.currentTopic,
            percentage,
            correct: this.correctAnswers,
            total: totalQuestions,
            date: new Date().toISOString()
        });

        // Ограничиваем историю последними 50 тестами
        if (this.stats.testHistory.length > 50)
        {
            this.stats.testHistory = this.stats.testHistory.slice(-50);
        }

        // Обновляем дневной прогресс
        const today = new Date().toISOString().split('T')[0];
        if (!this.stats.dailyProgress[today])
        {
            this.stats.dailyProgress[today] = { correct: 0, total: 0 };
        }
        this.stats.dailyProgress[today].correct += this.correctAnswers;
        this.stats.dailyProgress[today].total += totalQuestions;

        // Очищаем старые записи прогресса (старше 30 дней)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        Object.keys(this.stats.dailyProgress).forEach(key =>
        {
            if (new Date(key) < thirtyDaysAgo)
            {
                delete this.stats.dailyProgress[key];
            }
        });

        this.checkAchievements(percentage);
        this.saveStats();

        // Определяем результат
        let icon, title, subtitle;
        if (percentage >= 90)
        {
            icon = '🏆'; title = 'Превосходно!'; subtitle = 'Вы настоящий эксперт!';
        } else if (percentage >= 70)
        {
            icon = '🎉'; title = 'Отлично!'; subtitle = 'Хороший результат!';
        } else if (percentage >= 50)
        {
            icon = '👍'; title = 'Неплохо!'; subtitle = 'Есть над чем поработать';
        } else
        {
            icon = '📚'; title = 'Нужно подучить'; subtitle = 'Попробуйте ещё раз!';
        }

        this.elements.resultsIcon.textContent = icon;
        this.elements.resultsTitle.textContent = title;
        this.elements.resultsSubtitle.textContent = subtitle;
        this.elements.scoreValue.textContent = `${percentage}%`;
        this.elements.scoreCircle.style.setProperty('--score-percent', `${percentage}%`);
        this.elements.correctCount.textContent = this.correctAnswers;
        this.elements.wrongCount.textContent = totalQuestions - this.correctAnswers;

        this.showScreen('results');
        this.updateStatsDisplay();
        this.renderTopics();

        if (this.tg)
        {
            this.tg.HapticFeedback.notificationOccurred('success');
        }
    }

    retryQuiz()
    {
        if (this.currentTopic)
        {
            this.startQuiz(this.currentTopic, this.isLearningMode);
        }
    }

    // ==================== ДОСТИЖЕНИЯ ====================

    checkAchievements(percentage)
    {
        const newAchievements = [];

        if (this.stats.totalTests === 1 && !this.stats.achievements.includes('first'))
        {
            this.stats.achievements.push('first');
            newAchievements.push('🎯 Первый тест');
        }

        if (percentage === 100 && !this.stats.achievements.includes('perfect'))
        {
            this.stats.achievements.push('perfect');
            newAchievements.push('💯 Идеальный результат');
        }

        if (this.stats.totalTests >= 10 && !this.stats.achievements.includes('dedicated'))
        {
            this.stats.achievements.push('dedicated');
            newAchievements.push('🔥 10 тестов пройдено');
        }

        if (Object.keys(this.stats.bestScores).length >= 5 && !this.stats.achievements.includes('explorer'))
        {
            this.stats.achievements.push('explorer');
            newAchievements.push('🌟 Все темы изучены');
        }

        newAchievements.forEach(achievement =>
        {
            setTimeout(() => this.showToast(achievement, 'success'), 500);
        });

        this.updateAchievements();
    }

    updateAchievements()
    {
        const achievementsList = [
            { id: 'first', icon: '🎯', name: 'Первый тест' },
            { id: 'perfect', icon: '💯', name: 'Идеально' },
            { id: 'dedicated', icon: '🔥', name: '10 тестов' },
            { id: 'explorer', icon: '🌟', name: 'Все темы' }
        ];

        const achievementsGrid = document.getElementById('achievementsGrid');
        achievementsGrid.innerHTML = achievementsList.map(achievement =>
        {
            const unlocked = this.stats.achievements.includes(achievement.id);
            return `
                <div class="achievement ${unlocked ? 'unlocked' : ''}">
                    <div class="achievement-icon">${achievement.icon}</div>
                    <div class="achievement-name">${achievement.name}</div>
                </div>
            `;
        }).join('');
    }

    // ==================== УТИЛИТЫ ====================

    showToast(message, type = 'info')
    {
        const existingToast = document.querySelector('.toast');
        if (existingToast) existingToast.remove();

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);

        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() =>
        {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 2000);
    }

    shuffleArray(array)
    {
        for (let i = array.length - 1; i > 0; i--)
        {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }
}

// Инициализация приложения
let app;
document.addEventListener('DOMContentLoaded', () =>
{
    app = new InformaticsApp();
});
