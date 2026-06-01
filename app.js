// State Management
const state = {
  apiKey: localStorage.getItem('gemini_api_key') || '',
  modelName: localStorage.getItem('gemini_model_name') || 'models/gemini-1.5-flash',
  quiz: null, // { title, questions: [ { questionText, options: [], correctOptionIndex, explanation } ] }
  currentQuestionIndex: 0,
  answers: [], // Stores index of chosen option for each question
  score: 0,
  timeSpent: 0,
  timerInterval: null,
  isAnswered: false,
};

// Loading Messages Carousel
const LOADING_MESSAGES = [
  "Initializing connection with Gemini AI...",
  "Synthesizing questions based on your topic...",
  "Generating options and validation parameters...",
  "Formulating learning explanations...",
  "Formatting structured quiz response...",
  "Styling UI elements for quiz playback...",
  "Almost ready! Preparing the starting line..."
];
let loadingInterval = null;

// DOM Elements
const apiScreen = document.getElementById('apiScreen');
const configScreen = document.getElementById('configScreen');
const loadingScreen = document.getElementById('loadingScreen');
const playScreen = document.getElementById('playScreen');
const resultsScreen = document.getElementById('resultsScreen');

const apiKeyInput = document.getElementById('apiKeyInput');
const toggleApiKey = document.getElementById('toggleApiKey');
const validateKeyBtn = document.getElementById('validateKeyBtn');
const navKeyBtn = document.getElementById('navKeyBtn');

const topicInput = document.getElementById('topicInput');
const difficultySelect = document.getElementById('difficultySelect');
const questionsCount = document.getElementById('questionsCount');
const toneSelect = document.getElementById('toneSelect');
const generateQuizBtn = document.getElementById('generateQuizBtn');
const quickTopics = document.querySelectorAll('.tag-btn');

const loadingTitle = document.getElementById('loadingTitle');
const loadingSubtitle = document.getElementById('loadingSubtitle');

const questionCounter = document.getElementById('questionCounter');
const timerLabel = document.getElementById('timerLabel');
const progressBar = document.getElementById('progressBar');
const questionText = document.getElementById('questionText');
const answersList = document.getElementById('answersList');
const feedbackPanel = document.getElementById('feedbackPanel');
const feedbackTitle = document.getElementById('feedbackTitle');
const feedbackIcon = document.getElementById('feedbackIcon');
const feedbackHeadline = document.getElementById('feedbackHeadline');
const feedbackText = document.getElementById('feedbackText');
const nextQuestionBtn = document.getElementById('nextQuestionBtn');

const resultsBadge = document.getElementById('resultsBadge');
const badgeText = document.getElementById('badgeText');
const scoreCircleFill = document.getElementById('scoreCircleFill');
const scoreValue = document.getElementById('scoreValue');
const scoreTotal = document.getElementById('scoreTotal');
const statTime = document.getElementById('statTime');
const statAccuracy = document.getElementById('statAccuracy');
const retryQuizBtn = document.getElementById('retryQuizBtn');
const newQuizBtn = document.getElementById('newQuizBtn');
const reviewList = document.getElementById('reviewList');

const alertContainer = document.getElementById('alertContainer');

// Init application
function init() {
  // Setup Lucide icons initially
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // Bind Events
  toggleApiKey.addEventListener('click', toggleApiKeyVisibility);
  validateKeyBtn.addEventListener('click', handleApiKeySubmit);
  navKeyBtn.addEventListener('click', () => {
    showScreen('api');
  });
  
  generateQuizBtn.addEventListener('click', handleQuizGeneration);
  nextQuestionBtn.addEventListener('click', handleNextQuestion);
  retryQuizBtn.addEventListener('click', handleRetryQuiz);
  newQuizBtn.addEventListener('click', handleNewQuiz);

  // Quick Topic Selectors
  quickTopics.forEach(btn => {
    btn.addEventListener('click', () => {
      quickTopics.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      topicInput.value = btn.getAttribute('data-topic');
    });
  });

  // Load saved key if exists
  if (state.apiKey) {
    apiKeyInput.value = state.apiKey;
    navKeyBtn.classList.remove('hidden');
    showScreen('config');
    showAlert('API Key loaded from local storage.', 'success');
  } else {
    showScreen('api');
  }
}

// UI State Switcher
function showScreen(screenId) {
  apiScreen.classList.add('hidden');
  configScreen.classList.add('hidden');
  loadingScreen.classList.add('hidden');
  playScreen.classList.add('hidden');
  resultsScreen.classList.add('hidden');

  if (screenId === 'api') {
    apiScreen.classList.remove('hidden');
    navKeyBtn.classList.add('hidden');
  } else if (screenId === 'config') {
    configScreen.classList.remove('hidden');
    if (state.apiKey) navKeyBtn.classList.remove('hidden');
  } else if (screenId === 'loading') {
    loadingScreen.classList.remove('hidden');
  } else if (screenId === 'play') {
    playScreen.classList.remove('hidden');
  } else if (screenId === 'results') {
    resultsScreen.classList.remove('hidden');
  }
}

// Alerts helper
function showAlert(message, type = 'info') {
  const alert = document.createElement('div');
  alert.className = `alert ${type}`;
  
  let iconName = 'info';
  if (type === 'success') iconName = 'check-circle';
  if (type === 'error') iconName = 'alert-triangle';

  alert.innerHTML = `
    <i data-lucide="${iconName}"></i>
    <span>${message}</span>
  `;
  
  alertContainer.appendChild(alert);
  if (window.lucide) {
    window.lucide.createIcons({ attrs: { class: 'alert-icon' } });
  }

  // Remove after duration
  setTimeout(() => {
    alert.style.opacity = '0';
    alert.style.transform = 'translateY(-10px)';
    alert.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
    setTimeout(() => alert.remove(), 400);
  }, 4000);
}

// API Key Logic
function toggleApiKeyVisibility() {
  if (apiKeyInput.type === 'password') {
    apiKeyInput.type = 'text';
    toggleApiKey.setAttribute('data-lucide', 'eye-off');
  } else {
    apiKeyInput.type = 'password';
    toggleApiKey.setAttribute('data-lucide', 'eye');
  }
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

async function handleApiKeySubmit() {
  const keyInputVal = apiKeyInput.value.trim();
  if (!keyInputVal) {
    showAlert('Please enter an API key.', 'error');
    return;
  }

  validateKeyBtn.disabled = true;
  const originalContent = validateKeyBtn.innerHTML;
  validateKeyBtn.innerHTML = `
    <span class="spinner-ring" style="width:18px;height:18px;border-width:2px;margin:0;display:inline-block;animation:spin 0.8s linear infinite;"></span>
    <span>Verifying...</span>
  `;

  try {
    const isValid = await testGeminiApiKey(keyInputVal);
    if (isValid) {
      state.apiKey = keyInputVal;
      localStorage.setItem('gemini_api_key', keyInputVal);
      showAlert('API Key successfully validated!', 'success');
      navKeyBtn.classList.remove('hidden');
      showScreen('config');
    } else {
      showAlert('Invalid API Key format or response. Please try again.', 'error');
    }
  } catch (error) {
    console.error(error);
    showAlert(`Validation failed: ${error.message}`, 'error');
  } finally {
    validateKeyBtn.disabled = false;
    validateKeyBtn.innerHTML = originalContent;
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }
}

async function testGeminiApiKey(key) {
  // 1. Try to list models to discover the best one
  const listUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`;
  try {
    const listRes = await fetch(listUrl);
    if (listRes.ok) {
      const listData = await listRes.json();
      const models = listData.models || [];
      
      // Filter for models supporting generateContent
      const validModels = models.filter(m => 
        m.supportedGenerationMethods && 
        m.supportedGenerationMethods.includes('generateContent')
      );
      
      if (validModels.length > 0) {
        // Try to find a Flash model
        const flashModels = validModels.filter(m => m.name.toLowerCase().includes('flash'));
        
        if (flashModels.length > 0) {
          // Sort descending to prioritize newer versions (e.g. 2.5 > 1.5)
          flashModels.sort((a, b) => b.name.localeCompare(a.name));
          state.modelName = flashModels[0].name;
        } else {
          // Fallback to any valid model
          validModels.sort((a, b) => b.name.localeCompare(a.name));
          state.modelName = validModels[0].name;
        }
        
        localStorage.setItem('gemini_model_name', state.modelName);
        console.log(`Discovered model: ${state.modelName}`);
        return true;
      }
    }
  } catch (e) {
    console.warn("Model listing failed, trying direct validation call...", e);
  }

  // 2. Fallback to direct validation with common models
  const fallbackModels = [
    'models/gemini-2.5-flash',
    'models/gemini-1.5-flash',
    'models/gemini-pro'
  ];
  
  for (const model of fallbackModels) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/${model}:generateContent?key=${key}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Respond with the word 'OK'." }] }]
        })
      });
      if (response.ok) {
        state.modelName = model;
        localStorage.setItem('gemini_model_name', model);
        console.log(`Fallback validation succeeded using model: ${model}`);
        return true;
      }
    } catch (e) {
      // Continue to next model
    }
  }
  
  // 3. If all fallback models failed, make one final call with gemini-1.5-flash to propagate the true error message
  const finalUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`;
  const finalRes = await fetch(finalUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: "Respond with the word 'OK'." }] }]
    })
  });
  
  if (!finalRes.ok) {
    let errMsg = `HTTP ${finalRes.status}`;
    try {
      const errData = await finalRes.json();
      if (errData?.error?.message) {
        errMsg = errData.error.message;
      }
    } catch (e) {}
    throw new Error(errMsg);
  }
  
  return false;
}

// Loading text cycling
function startLoadingCarousel(titleText) {
  loadingTitle.textContent = titleText;
  let index = 0;
  loadingSubtitle.textContent = LOADING_MESSAGES[0];
  
  loadingInterval = setInterval(() => {
    index = (index + 1) % LOADING_MESSAGES.length;
    loadingSubtitle.style.opacity = '0';
    setTimeout(() => {
      loadingSubtitle.textContent = LOADING_MESSAGES[index];
      loadingSubtitle.style.opacity = '1';
    }, 300);
  }, 2500);
}

function stopLoadingCarousel() {
  if (loadingInterval) {
    clearInterval(loadingInterval);
    loadingInterval = null;
  }
}

// Generate Quiz Event
async function handleQuizGeneration() {
  const topic = topicInput.value.trim();
  if (!topic) {
    showAlert('Please enter a topic or subject.', 'error');
    return;
  }

  const difficulty = difficultySelect.value;
  const count = parseInt(questionsCount.value);
  const tone = toneSelect.value;

  showScreen('loading');
  startLoadingCarousel("Generating Your Quiz");

  try {
    state.quiz = await requestQuizFromGemini(topic, difficulty, count, tone);
    showAlert('Quiz generated successfully!', 'success');
    stopLoadingCarousel();
    startQuiz();
  } catch (error) {
    console.error(error);
    stopLoadingCarousel();
    showAlert(`Failed to generate quiz: ${error.message || 'Unknown error'}`, 'error');
    showScreen('config');
  }
}

// Gemini API Generation Call
async function requestQuizFromGemini(topic, difficulty, count, tone) {
  const url = `https://generativelanguage.googleapis.com/v1beta/${state.modelName}:generateContent?key=${state.apiKey}`;
  
  const prompt = `Generate a quiz about the topic: "${topic}".
Difficulty level: ${difficulty}.
Number of questions: ${count}.
Quiz style/tone: ${tone}.

Make sure to construct exactly ${count} multiple choice questions.
For each question, provide:
1. "questionText": Clear, concise, and challenging question statement.
2. "options": Exactly 4 plausible and distinct choices.
3. "correctOptionIndex": The exact 0-based index of the correct answer in the options array (0, 1, 2, or 3).
4. "explanation": A detailed, educational explanation of why the correct answer is right and why the incorrect ones are wrong.

Do not use placeholders. Use accurate facts. Ensure correctOptionIndex matches the correct text value accurately.`;

  const requestBody = {
    contents: [{
      parts: [{ text: prompt }]
    }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          questions: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                questionText: { type: "STRING" },
                options: {
                  type: "ARRAY",
                  items: { type: "STRING" }
                },
                correctOptionIndex: { type: "INTEGER" },
                explanation: { type: "STRING" }
              },
              required: ["questionText", "options", "correctOptionIndex", "explanation"]
            }
          }
        },
        required: ["title", "questions"]
      }
    }
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error?.message || `API error: ${response.status}`);
  }

  const result = await response.json();
  const textResponse = result.candidates?.[0]?.content?.parts?.[0]?.text;
  
  if (!textResponse) {
    throw new Error("Empty content returned from Gemini API");
  }

  const parsedQuiz = JSON.parse(textResponse);
  
  // Validation: Check structure
  if (!parsedQuiz.questions || !Array.isArray(parsedQuiz.questions) || parsedQuiz.questions.length === 0) {
    throw new Error("Invalid quiz structure generated");
  }

  return parsedQuiz;
}

// Start Quiz Session
function startQuiz() {
  state.currentQuestionIndex = 0;
  state.answers = [];
  state.score = 0;
  state.timeSpent = 0;
  state.isAnswered = false;
  state.questionSecondsLeft = 30;

  // Start Timer
  if (state.timerInterval) clearInterval(state.timerInterval);
  if (state.autoAdvanceInterval) clearInterval(state.autoAdvanceInterval);
  state.autoAdvanceInterval = null;
  
  timerLabel.textContent = "30s";
  timerLabel.parentElement.classList.remove('warning');
  
  state.timerInterval = setInterval(() => {
    state.timeSpent++;
    if (!state.isAnswered) {
      state.questionSecondsLeft--;
      if (state.questionSecondsLeft <= 10) {
        timerLabel.parentElement.classList.add('warning');
      } else {
        timerLabel.parentElement.classList.remove('warning');
      }

      if (state.questionSecondsLeft <= 0) {
        timerLabel.textContent = "0s";
        handleQuestionTimeOut();
      } else {
        timerLabel.textContent = `${state.questionSecondsLeft}s`;
      }
    }
  }, 1000);

  showScreen('play');
  renderQuestion();
}

// Render active question
function renderQuestion() {
  state.isAnswered = false;
  state.questionSecondsLeft = 30;
  timerLabel.textContent = "30s";
  timerLabel.parentElement.classList.remove('warning');

  // Clear any active auto-advance interval
  if (state.autoAdvanceInterval) {
    clearInterval(state.autoAdvanceInterval);
    state.autoAdvanceInterval = null;
  }
  
  feedbackPanel.classList.add('hidden');
  nextQuestionBtn.disabled = true;
  nextQuestionBtn.innerHTML = `
    <span>${state.currentQuestionIndex === state.quiz.questions.length - 1 ? 'Finish Quiz' : 'Next Question'}</span>
    <i data-lucide="arrow-right"></i>
  `;

  const question = state.quiz.questions[state.currentQuestionIndex];
  
  // Update Header progress
  questionCounter.textContent = `Question ${state.currentQuestionIndex + 1} of ${state.quiz.questions.length}`;
  const progressPercent = ((state.currentQuestionIndex) / state.quiz.questions.length) * 100;
  progressBar.style.width = `${progressPercent}%`;

  // Question Text
  questionText.textContent = question.questionText;

  // Options List
  answersList.innerHTML = '';
  const optionLetters = ['A', 'B', 'C', 'D'];
  
  question.options.forEach((optText, index) => {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.innerHTML = `
      <div style="display:flex; align-items:center; gap: 0.875rem;">
        <span class="option-letter">${optionLetters[index]}</span>
        <span>${escapeHtml(optText)}</span>
      </div>
    `;
    btn.addEventListener('click', () => handleOptionSelection(index));
    answersList.appendChild(btn);
  });

  if (window.lucide) {
    window.lucide.createIcons();
  }
}

// Option selection event
function handleOptionSelection(selectedIndex) {
  if (state.isAnswered) return;
  state.isAnswered = true;
  state.answers.push(selectedIndex);

  // Clear warning class from timer wrapper
  timerLabel.parentElement.classList.remove('warning');

  const question = state.quiz.questions[state.currentQuestionIndex];
  const isCorrect = selectedIndex === question.correctOptionIndex;

  if (isCorrect) {
    state.score++;
  }

  // Update button visual styles
  const buttons = answersList.querySelectorAll('.option-btn');
  buttons.forEach((btn, idx) => {
    btn.disabled = true;
    if (idx === question.correctOptionIndex) {
      btn.classList.add('correct');
      btn.querySelector('.option-letter').innerHTML = '✓';
    } else if (idx === selectedIndex) {
      btn.classList.add('incorrect');
      btn.querySelector('.option-letter').innerHTML = '✗';
    }
  });

  // Render Explanations
  feedbackPanel.classList.remove('hidden');
  if (isCorrect) {
    feedbackPanel.className = 'feedback-panel correct';
    feedbackTitle.className = 'feedback-title correct';
    feedbackIcon.setAttribute('data-lucide', 'check-circle');
    feedbackHeadline.textContent = 'Correct!';
  } else {
    feedbackPanel.className = 'feedback-panel incorrect';
    feedbackTitle.className = 'feedback-title incorrect';
    feedbackIcon.setAttribute('data-lucide', 'x-circle');
    feedbackHeadline.textContent = 'Incorrect';
  }

  feedbackText.textContent = question.explanation;
  nextQuestionBtn.disabled = false;

  if (window.lucide) {
    window.lucide.createIcons();
  }
}

// Timeout handler for unanswered questions
function handleQuestionTimeOut() {
  if (state.isAnswered) return;
  state.isAnswered = true;
  state.answers.push(null); // Mark as unanswered

  const question = state.quiz.questions[state.currentQuestionIndex];

  // Disable options and highlight correct answer
  const buttons = answersList.querySelectorAll('.option-btn');
  buttons.forEach((btn, idx) => {
    btn.disabled = true;
    if (idx === question.correctOptionIndex) {
      btn.classList.add('correct');
      btn.querySelector('.option-letter').innerHTML = '✓';
    }
  });

  // Render Time's Up feedback
  feedbackPanel.classList.remove('hidden');
  feedbackPanel.className = 'feedback-panel incorrect';
  feedbackTitle.className = 'feedback-title incorrect';
  feedbackIcon.setAttribute('data-lucide', 'alert-circle');
  feedbackHeadline.textContent = "Time's Up!";
  feedbackText.textContent = question.explanation;

  if (window.lucide) {
    window.lucide.createIcons();
  }

  // Clear timer warning class
  timerLabel.parentElement.classList.remove('warning');

  // Start 3-second auto-advance countdown
  let autoAdvanceSeconds = 3;
  nextQuestionBtn.disabled = false;
  
  const nextBtnText = state.currentQuestionIndex === state.quiz.questions.length - 1 ? 'Finish Quiz' : 'Next Question';
  nextQuestionBtn.innerHTML = `
    <span>${nextBtnText} (Auto-advancing in ${autoAdvanceSeconds}s...)</span>
    <i data-lucide="arrow-right"></i>
  `;

  if (window.lucide) {
    window.lucide.createIcons();
  }

  state.autoAdvanceInterval = setInterval(() => {
    autoAdvanceSeconds--;
    if (autoAdvanceSeconds <= 0) {
      clearInterval(state.autoAdvanceInterval);
      state.autoAdvanceInterval = null;
      handleNextQuestion();
    } else {
      nextQuestionBtn.innerHTML = `
        <span>${nextBtnText} (Auto-advancing in ${autoAdvanceSeconds}s...)</span>
        <i data-lucide="arrow-right"></i>
      `;
      if (window.lucide) {
        window.lucide.createIcons();
      }
    }
  }, 1000);
}

// Handle transition between questions
function handleNextQuestion() {
  // Clear any active auto-advance interval
  if (state.autoAdvanceInterval) {
    clearInterval(state.autoAdvanceInterval);
    state.autoAdvanceInterval = null;
  }

  state.currentQuestionIndex++;
  if (state.currentQuestionIndex < state.quiz.questions.length) {
    renderQuestion();
  } else {
    showResults();
  }
}

// Show final scoreboard
function showResults() {
  if (state.timerInterval) clearInterval(state.timerInterval);
  if (state.autoAdvanceInterval) clearInterval(state.autoAdvanceInterval);
  state.autoAdvanceInterval = null;
  progressBar.style.width = '100%';

  showScreen('results');

  // Badge Allocation
  const percentage = (state.score / state.quiz.questions.length) * 100;
  let badge = 'Novice 🧪';
  let badgeClass = 'rgba(239, 68, 68, 0.15)';
  
  if (percentage === 100) {
    badge = 'Gemini Master 🏆';
  } else if (percentage >= 80) {
    badge = 'Scholar 🎓';
  } else if (percentage >= 50) {
    badge = 'Explorer 🧭';
  }

  badgeText.textContent = badge;

  // Stats Text
  const minutes = Math.floor(state.timeSpent / 60);
  const seconds = state.timeSpent % 60;
  statTime.textContent = `${minutes}m ${seconds}s`;
  statAccuracy.textContent = `${Math.round(percentage)}%`;

  // Score Count Animated
  scoreValue.textContent = state.score;
  scoreTotal.textContent = `out of ${state.quiz.questions.length}`;

  // Score Circle Animation
  // stroke-dasharray: 502
  const dashoffset = 502 - (502 * percentage) / 100;
  
  // Add brief delay to start transition smoothly after rendering
  setTimeout(() => {
    scoreCircleFill.style.strokeDashoffset = dashoffset;
  }, 100);

  // Review List
  renderReviewList();
}

// Renders the collapse reviews list
function renderReviewList() {
  reviewList.innerHTML = '';
  
  state.quiz.questions.forEach((q, qIdx) => {
    const userAnsIdx = state.answers[qIdx];
    const isCorrect = userAnsIdx === q.correctOptionIndex;
    
    const reviewItem = document.createElement('div');
    reviewItem.className = 'review-item';
    
    reviewItem.innerHTML = `
      <div class="review-item-header">
        <span class="review-item-title">
          <i data-lucide="${isCorrect ? 'check-circle-2' : 'x-circle'}" class="${isCorrect ? 'correct' : 'incorrect'}"></i>
          <span>${qIdx + 1}. ${escapeHtml(q.questionText)}</span>
        </span>
        <i data-lucide="chevron-down" class="chevron"></i>
      </div>
      <div class="review-item-content">
        <div class="review-options">
          ${q.options.map((optText, oIdx) => {
            let optClass = 'neutral';
            if (oIdx === q.correctOptionIndex) optClass = 'correct';
            else if (oIdx === userAnsIdx) optClass = 'incorrect';
            
            return `
              <div class="review-option ${optClass}">
                <strong>${['A', 'B', 'C', 'D'][oIdx]}:</strong> ${escapeHtml(optText)}
                ${oIdx === q.correctOptionIndex ? ' (Correct Answer)' : ''}
                ${oIdx === userAnsIdx && !isCorrect ? ' (Your Selection)' : ''}
              </div>
            `;
          }).join('')}
        </div>
        <div class="review-explanation">
          <strong>Explanation:</strong> ${escapeHtml(q.explanation)}
        </div>
      </div>
    `;

    // Collapsible Trigger
    const header = reviewItem.querySelector('.review-item-header');
    header.addEventListener('click', () => {
      const isOpen = reviewItem.classList.contains('open');
      // Close others
      reviewList.querySelectorAll('.review-item').forEach(item => item.classList.remove('open'));
      
      if (!isOpen) {
        reviewItem.classList.add('open');
      }
    });

    reviewList.appendChild(reviewItem);
  });

  if (window.lucide) {
    window.lucide.createIcons();
  }
}

// Retry quiz with same questions
function handleRetryQuiz() {
  startQuiz();
}

// Return to setup configurations
function handleNewQuiz() {
  showScreen('config');
}

// HTML escape helper
function escapeHtml(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Run Initialization
document.addEventListener('DOMContentLoaded', init);
window.addEventListener('load', () => {
  // Extra safety call if DOMContentLoaded fired early
  if (window.lucide) {
    window.lucide.createIcons();
  }
});
