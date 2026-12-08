(function () {
  "use strict";

  var output = document.getElementById("output");
  var actionButtons = Array.prototype.slice.call(
    document.querySelectorAll("button[data-method]"),
  );

  function setBusy(busy) {
    actionButtons.forEach(function (button) {
      button.disabled = busy;
    });
  }

  function printResult(title, status, data) {
    var blocks = [title];
    if (status) blocks.push("HTTP: " + status);
    blocks.push(
      typeof data === "string" ? data : JSON.stringify(data, null, 2),
    );
    output.value = blocks.join("\n\n");
    output.scrollTop = output.scrollHeight;
  }

  function credentials() {
    var idInstanceField = document.getElementById("idInstance");
    var tokenField = document.getElementById("apiTokenInstance");
    var idInstance = idInstanceField.value.trim();
    var apiTokenInstance = tokenField.value.trim();

    if (!idInstance || !apiTokenInstance) {
      printResult(
        "Не заданы параметры подключения",
        "",
        "Заполните idInstance и ApiTokenInstance.",
      );
      (!idInstance ? idInstanceField : tokenField).focus();
      return null;
    }

    return { idInstance: idInstance, apiTokenInstance: apiTokenInstance };
  }

  async function request(method, payload) {
    var creds = credentials();
    if (!creds) return;

    var url =
      "https://api.green-api.com/waInstance" +
      creds.idInstance +
      "/" +
      method +
      "/" +
      creds.apiTokenInstance;
    var options = { method: payload ? "POST" : "GET" };

    if (payload) {
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(payload);
    }

    var controller = new AbortController();
    var timer = setTimeout(function () {
      controller.abort();
    }, 30000);
    options.signal = controller.signal;

    setBusy(true);
    output.value = "Выполняется " + method + "…";

    try {
      var response = await fetch(url, options);
      var raw = await response.text();
      var data = raw;
      try {
        data = JSON.parse(raw);
      } catch (parseError) {
        /* ответ не JSON — показываем как есть */
      }
      printResult(
        method + ": " + (response.ok ? "успешно" : "ошибка"),
        response.status + " " + response.statusText,
        data,
      );
    } catch (error) {
      printResult(
        method + ": ошибка запроса",
        "",
        error.name === "AbortError"
          ? "Превышено время ожидания (30 секунд)."
          : String(error),
      );
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  function normalizeChatId(value) {
    var trimmed = value.trim();
    if (!trimmed) return "";
    if (trimmed.indexOf("@") !== -1) return trimmed;
    var digits = trimmed.replace(/\D/g, "");
    return digits ? digits + "@c.us" : trimmed;
  }

  function fileNameFromUrl(urlFile) {
    try {
      var segment = new URL(urlFile).pathname.split("/").filter(Boolean).pop();
      return segment ? decodeURIComponent(segment) : "file";
    } catch (error) {
      return "file";
    }
  }

  async function sendMessage() {
    var chatId = normalizeChatId(document.getElementById("chatId").value);
    var message = document.getElementById("message").value;

    if (!chatId || !message.trim()) {
      printResult(
        "sendMessage: не хватает данных",
        "",
        "Заполните chatId и текст сообщения.",
      );
      (!chatId
        ? document.getElementById("chatId")
        : document.getElementById("message")
      ).focus();
      return;
    }

    await request("sendMessage", { chatId: chatId, message: message });
  }

  async function sendFileByUrl() {
    var chatId = normalizeChatId(document.getElementById("fileChatId").value);
    var urlFile = document.getElementById("urlFile").value.trim();
    var fileName = document.getElementById("fileName").value.trim();
    var caption = document.getElementById("caption").value.trim();

    if (!chatId || !urlFile) {
      printResult(
        "sendFileByUrl: не хватает данных",
        "",
        "Заполните chatId и urlFile.",
      );
      (!chatId
        ? document.getElementById("fileChatId")
        : document.getElementById("urlFile")
      ).focus();
      return;
    }

    var payload = {
      chatId: chatId,
      urlFile: urlFile,
      fileName: fileName || fileNameFromUrl(urlFile),
    };
    if (caption) payload.caption = caption;

    await request("sendFileByUrl", payload);
  }

  actionButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      var method = button.getAttribute("data-method");
      if (method === "sendMessage") return sendMessage();
      if (method === "sendFileByUrl") return sendFileByUrl();
      return request(method, null);
    });
  });

  document.getElementById("clearResult").addEventListener("click", function () {
    output.value = "";
  });
})();
