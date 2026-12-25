import { CODE_COUNT, LOWER, MAX_LENGTH, MULTIPLIER, RESERVED, UPPER } from "./code-rules.js";

// В Dart регистр меняется отдельно у каждой кодовой точки, включая символы вне BMP.
const letters = [...LOWER];
const lowercase = new Map([...UPPER].map((letter, index) => [letter, letters[index]]));

/** Проверяет полное имя, чтобы совпадение четырёх цифр не блокировало другие профили. */
async function isReserved(name) {
  const bytes = new TextEncoder().encode(name);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return RESERVED.has(hex);
}

/** Повторяет DeviceProfile.tryParse и DeviceProfile.code без отправки данных. */
export async function profileCode(input) {
  // Dart, в отличие от String.trim в JS, обрезает также U+0085.
  const space = /[\s\u0085]/u;
  let start = 0;
  let end = input.length;
  while (start < end && space.test(input[start])) start++;
  while (end > start && space.test(input[end - 1])) end--;
  const name = input.slice(start, end);
  if (!name) return { error: "empty" };
  if (name.length > MAX_LENGTH) return { error: "long" };
  if (/[\x00-\x1f\x7f]/u.test(name)) return { error: "invalid" };

  const key = [...name].map(letter => lowercase.get(letter) ?? letter).join("");
  if (await isReserved(key)) return { error: "reserved" };

  let value = 0;
  for (const letter of key) {
    value = (value * MULTIPLIER + letter.codePointAt(0)) % CODE_COUNT;
  }
  return { code: String(value).padStart(4, "0") };
}

/** Строки страницы, включая сообщения для клавиатуры и экранного диктора. */
const messages = {
  ru: {
    home: "Главная", support: "Поддержка", privacy: "Политика конфиденциальности",
    heading: "Код для входа",
    lead: "Введи имя или логин, с которым хочешь слушать музыку с устройства в Nearby Music.",
    label: "Имя или логин", get: "Получить код", copy: "Скопировать", copied: "Скопировано",
    hint: "Вернись в приложение. Введи то же имя, а в поле «Пароль» укажи эти четыре цифры.",
    note: "Имя остаётся в браузере. Любой, кто его знает, может получить тот же код.",
    empty: "Введи имя или логин.", long: "Используй не больше 128 символов.",
    invalid: "Убери управляющие символы из имени.", reserved: "Это имя занято. Выбери другое.",
    manual: "Выдели и скопируй код вручную. В приложении введи его в поле «Пароль».",
    failed: "Не удалось получить код. Открой страницу по HTTPS в современном браузере."
  },
  en: {
    home: "Overview", support: "Support", privacy: "Privacy Policy",
    heading: "Sign-in code",
    lead: "Enter the name you want to use for your local music profile in Nearby Music.",
    label: "Name or username", get: "Get code", copy: "Copy", copied: "Copied",
    hint: "Return to the app. Enter the same name and use these four digits as your password.",
    note: "Your name stays in this browser. Anyone who knows it can get the same code.",
    empty: "Enter a name or username.", long: "Use up to 128 characters.",
    invalid: "Remove control characters from the name.", reserved: "That name is taken. Choose another one.",
    manual: "Select and copy the code manually. Enter it in the password field in the app.",
    failed: "Couldn’t generate a code. Open this page over HTTPS in a modern browser."
  },
  uk: {
    home: "Головна", support: "Підтримка", privacy: "Політика конфіденційності",
    heading: "Код для входу",
    lead: "Введи ім’я або логін, з яким хочеш слухати музику з пристрою в Nearby Music.",
    label: "Ім’я або логін", get: "Отримати код", copy: "Скопіювати", copied: "Скопійовано",
    hint: "Повернись у застосунок. Введи те саме ім’я, а в полі «Пароль» вкажи ці чотири цифри.",
    note: "Ім’я залишається в браузері. Кожен, хто його знає, може отримати той самий код.",
    empty: "Введи ім’я або логін.", long: "Використай до 128 символів.",
    invalid: "Прибери керівні символи з імені.", reserved: "Це ім’я зайняте. Вибери інше.",
    manual: "Виділи та скопіюй код вручну. У застосунку введи його в полі «Пароль».",
    failed: "Не вдалося отримати код. Відкрий сторінку через HTTPS у сучасному браузері."
  },
  de: {
    home: "Startseite", support: "Support", privacy: "Datenschutz",
    heading: "Anmeldecode",
    lead: "Gib den Namen ein, den du für deine lokale Musik in Nearby Music verwenden möchtest.",
    label: "Name oder Benutzername", get: "Code abrufen", copy: "Kopieren", copied: "Kopiert",
    hint: "Gehe zurück zur App und gib denselben Namen und diese vier Ziffern als Passwort ein.",
    note: "Dein Name bleibt im Browser. Wer ihn kennt, kann denselben Code abrufen.",
    empty: "Gib einen Namen ein.", long: "Verwende höchstens 128 Zeichen.",
    invalid: "Entferne die Steuerzeichen aus dem Namen.", reserved: "Dieser Name ist vergeben. Wähle einen anderen.",
    manual: "Markiere und kopiere den Code manuell. Gib ihn in der App als Passwort ein.",
    failed: "Der Code konnte nicht erstellt werden. Öffne die Seite über HTTPS in einem aktuellen Browser."
  }
};

/** Подключает локализацию и действия только после успешной загрузки правил. */
function initialize() {
  const requested = [location.hash.slice(1), ...(navigator.languages || [navigator.language])];
  const language = requested.map(value => value.split(/[-_]/)[0].toLowerCase())
    .find(value => Object.prototype.hasOwnProperty.call(messages, value)) || "en";
  const text = messages[language];
  document.documentElement.lang = language;
  document.title = text.heading + " | Nearby Music";
  for (const node of document.querySelectorAll("[data-text]")) {
    node.textContent = text[node.dataset.text];
  }

  const form = document.getElementById("generator");
  const field = document.getElementById("username");
  const submit = form.querySelector("button");
  const error = document.getElementById("error");
  const result = document.getElementById("result");
  const digits = document.getElementById("digits");
  const copy = document.getElementById("copy");
  const copyLabel = copy.querySelector("span");
  const hint = document.getElementById("hint");
  digits.setAttribute("aria-label", text.heading);
  let revision = 0;

  /** Прежний код и запоздалый результат не должны относиться к другому имени. */
  function clearResult() {
    revision++;
    error.textContent = "";
    field.removeAttribute("aria-invalid");
    result.hidden = true;
    digits.value = "";
    hint.textContent = text.hint;
    copyLabel.textContent = text.copy;
    submit.hidden = false;
    submit.disabled = false;
  }

  /** Enter и кнопка рассчитывают код без перехода и сетевого запроса. */
  async function generate(event) {
    event.preventDefault();
    const version = ++revision;
    const input = field.value;
    submit.disabled = true;
    const answer = await profileCode(input).catch(() => ({ error: "failed" }));
    if (version !== revision || field.value !== input) return;
    submit.disabled = false;
    if (answer.error) {
      error.textContent = text[answer.error];
      field.setAttribute("aria-invalid", "true");
      field.focus();
      return;
    }
    error.textContent = "";
    field.removeAttribute("aria-invalid");
    digits.value = answer.code;
    submit.hidden = true;
    result.hidden = false;
    field.blur();
    copy.focus({ preventScroll: true });
    result.scrollIntoView({ block: "nearest" });
  }

  /** При отказе буфера обмена цифры доступны для обычного выделения. */
  async function copyCode() {
    const version = revision;
    try {
      await navigator.clipboard.writeText(digits.value);
      if (version === revision) copyLabel.textContent = text.copied;
    } catch {
      if (version === revision) {
        hint.textContent = text.manual;
        const value = digits.firstChild;
        if (value) window.getSelection()?.setBaseAndExtent(value, 0, value, value.length);
      }
    }
  }

  field.addEventListener("input", clearResult);
  form.addEventListener("submit", generate);
  copy.addEventListener("click", copyCode);
  clearResult();
}

if (typeof document !== "undefined") initialize();
