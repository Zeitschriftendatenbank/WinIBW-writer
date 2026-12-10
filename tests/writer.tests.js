TestRunner.add("Writer_searchRegexCheckbox", function () {
    var saved = {}, key, checked, unchecked, otherAction, evaluated;
    for (key in Writer) {
        if (Writer.hasOwnProperty(key)) {
            saved[key] = Writer[key];
        }
    }
    Writer.configure = function () { return false; };
    toolStart({ idSuche: "\\d+", idCheckboxSuche: "true", idCheckboxCase: "true" });
    checked = { regex: Writer.regex, caseSensitive: Writer.caseSensitive, suche: Writer.suche };
    toolStart({ idSuche: "\\d+", idCheckboxSuche: "false", idCheckboxCase: "false" });
    unchecked = { regex: Writer.regex, caseSensitive: Writer.caseSensitive };
    toolStart({ idErsetze: "first\\nsecond", idCheckboxEval: "true" });
    evaluated = Writer.ersetze;
    toolStart({ aktion: "ergaenzen", idCheckboxSuche: "true" });
    otherAction = Writer.regex;
    for (key in saved) {
        if (saved.hasOwnProperty(key)) {
            Writer[key] = saved[key];
        }
    }
    TestRunner.assert(checked.regex && checked.caseSensitive, "Checked options must be enabled");
    TestRunner.assert(checked.suche === "\\d+", "Regex search text must be preserved");
    TestRunner.assert(!unchecked.regex && !unchecked.caseSensitive, "Unchecked options must be disabled");
    TestRunner.assert(evaluated === "first\nsecond", "The dialog's eval checkbox must decode replacement escapes");
    TestRunner.assert(!otherAction, "Regex search applies only to replacement");
});

TestRunner.add("Writer_databaseConfiguration", function () {
    var originalActiveWindow = activeWindow, originalMessageBox = messageBox,
        originalConfig = Writer.config, database = "K10plus", library = "1999",
        user = "other", messages = [], k10, dnb, unknown;
    activeWindow = {
        getVariable: function (name) {
            if (name === "P3GCN") { return database; }
            if (name === "P3GUL") { return library; }
            if (name === "P3GUK") { return user; }
            return "";
        }
    };
    messageBox = function (title, text) { messages.push(text); };
    k10 = Writer.configure() && Writer.level("3433") === "1" &&
        Writer.level("E123") === "2" && Writer.allowed("0");
    database = "DNB";
    library = "other";
    user = "6001";
    dnb = Writer.configure() && Writer.level("1800") === "0" &&
        Writer.level("3433") === "0" &&
        Writer.level("E123") === "2" && Writer.allowed("0") &&
        Writer.config.notice.indexOf("Zentralredaktion") !== -1;
    database = "toString";
    unknown = !Writer.configure() && messages.length === 1;
    activeWindow = originalActiveWindow;
    messageBox = originalMessageBox;
    Writer.config = originalConfig;
    TestRunner.assert(k10, "K10plus field levels and library permissions should be applied");
    TestRunner.assert(dnb, "DNB field levels and user permissions should be applied after switching");
    TestRunner.assert(unknown, "Unknown databases must be rejected with a message");
});

TestRunner.add("Writer_warnsForUnauthorizedTitleField", function () {
    var saved = {}, key, originalActiveWindow = activeWindow,
        originalPrompter = utility.newPrompter, warning = "", commands = 0;
    for (key in Writer) {
        if (Writer.hasOwnProperty(key)) {
            saved[key] = Writer[key];
        }
    }
    activeWindow = {
        getVariable: function (name) {
            if (name === "P3GCN") { return "DNB"; }
            if (name === "P3GUL") { return "0001"; }
            if (name === "P3GUK") { return "6006"; }
            return "";
        },
        command: function () { commands += 1; }
    };
    utility.newPrompter = function () {
        return { confirmEx: function (title, text) { warning = text; return 1; } };
    };
    toolStart({ idKategorie1: "1800", idSuche: "text" });
    activeWindow = originalActiveWindow;
    utility.newPrompter = originalPrompter;
    for (key in saved) {
        if (saved.hasOwnProperty(key)) {
            Writer[key] = saved[key];
        }
    }
    TestRunner.assert(warning.indexOf("Zentralredaktion") !== -1, "Unauthorized title edits must show the DNB warning");
    TestRunner.assert(commands === 0, "Cancelling the warning must not send commands");
});

TestRunner.add("Writer_reportsFailedEditorOpen", function () {
    var originalActiveWindow = activeWindow, originalMessages = utility.messages,
        originalConfig = Writer.config, originalFeldVon = Writer.feldVon,
        originalFehler = Writer.fehler, errors;
    activeWindow = {
        materialCode: "Aa",
        status: "ERROR",
        getVariable: function (name) {
            if (name === "P3GUL") { return "7777"; }
            if (name === "P3GUK") { return "6001"; }
            if (name === "P3GPP") { return "123"; }
            return "";
        },
        command: function () {}
    };
    utility.messages = function () {
        return { count: 1, item: function () { return { text: "CBS error" }; } };
    };
    Writer.config = Writer.configurations.DNB;
    Writer.feldVon = "1800";
    Writer.fehler = [];
    Writer.editMainOrLocal();
    activeWindow.status = "OK";
    Writer.editMainOrLocal();
    errors = Writer.fehler;
    activeWindow = originalActiveWindow;
    utility.messages = originalMessages;
    Writer.config = originalConfig;
    Writer.feldVon = originalFeldVon;
    Writer.fehler = originalFehler;
    TestRunner.assert(errors.length === 2 && errors[0].indexOf("CBS error") !== -1 &&
        errors[1].indexOf("Bearbeitungsmodus") !== -1,
        "A failed or missing editor must be reported");
});

TestRunner.add("Writer_logRecords", function () {
    var originalFactory = utility.newFileOutput, originalPath = Writer.protokollPfad,
        originalName = Writer.protokollDatei, contents = "", modes = [], names = [],
        started, first, second, path;
    utility.newFileOutput = function () {
        return {
            setTruncate: function (value) { modes.push(value); },
            createSpecial: function (dir, name) { names.push(dir + ":" + name); return true; },
            write: function (text) { contents += text; return true; },
            getPath: function () { return "C:\\profile\\listen\\protokoll.txt"; },
            close: function () {}
        };
    };
    started = Writer.startLog();
    first = Writer.writeLog("371 Original 1");
    second = Writer.writeLog("371 Original 2");
    path = Writer.protokollPfad;
    utility.newFileOutput = originalFactory;
    Writer.protokollPfad = originalPath;
    Writer.protokollDatei = originalName;
    TestRunner.assert(started && first && second, "Log writes should succeed");
    TestRunner.assert(modes.join(",") === "true,false,false", "Records must be appended");
    TestRunner.assert(names[0] === names[1] && names[1] === names[2], "All writes must target the same file");
    TestRunner.assert(contents.indexOf("371 Original 1") < contents.indexOf("371 Original 2") &&
        contents.indexOf("371 Original 1") !== -1, "Original records must both be logged in order");
    TestRunner.assert(path === "C:\\profile\\listen\\protokoll.txt", "Log path should be available");
});

TestRunner.add("Writer_replaceStopsAfterFieldRange", function () {
    var originalActiveWindow = activeWindow, originalFeldVon = Writer.feldVon,
        originalFeldBis = Writer.feldBis, originalBedingung1 = Writer.bedingung1,
        originalBedingung2Feld = Writer.bedingung2Feld, originalRegex = Writer.regex,
        originalSuche = Writer.suche, originalCaseSensitive = Writer.caseSensitive,
        originalWort = Writer.wort, tags = ["100", "245", "500", "600"],
        position = 0, lineDowns = 0, fieldsStarted = 0, title;
    title = {
        currentLineNumber: 0,
        tag: tags[0],
        endOfBuffer: function () { this.currentLineNumber = tags.length; },
        startOfBuffer: function () { position = 0; this.tag = tags[position]; },
        startOfField: function () { fieldsStarted += 1; },
        find: function () { return false; },
        endOfField: function () {},
        lineDown: function () {
            lineDowns += 1;
            position += 1;
            this.tag = tags[position] || "";
        }
    };
    activeWindow = { title: title };
    Writer.feldVon = "100";
    Writer.feldBis = "245";
    Writer.bedingung1 = "";
    Writer.bedingung2Feld = "";
    Writer.regex = false;
    Writer.suche = "not-found";
    Writer.caseSensitive = false;
    Writer.wort = false;
    Writer.replaceFields();
    activeWindow = originalActiveWindow;
    Writer.feldVon = originalFeldVon;
    Writer.feldBis = originalFeldBis;
    Writer.bedingung1 = originalBedingung1;
    Writer.bedingung2Feld = originalBedingung2Feld;
    Writer.regex = originalRegex;
    Writer.suche = originalSuche;
    Writer.caseSensitive = originalCaseSensitive;
    Writer.wort = originalWort;
    TestRunner.assert(fieldsStarted === 2, "Only fields through feldBis should be processed");
    TestRunner.assert(lineDowns === 2, "Iteration should stop at the first tag after feldBis");
});
