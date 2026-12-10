/* ZDB Suche/Ersetze fuer WinIBW4/WebView2. */
var Writer = {
    aktion: "",
    suche: "",
    ersetze: "",
    feldVon: "",
    feldBis: "",
    bedingung1: "",
    bedingung2Feld: "",
    bedingung2Text: "",
    regex: false,
    regexBedingung1: false,
    regexBedingung2: false,
    wort: false,
    caseSensitive: false,
    fehler: [],
    bearbeitet: 0,
    protokollPfad: "",
    protokollDatei: ""
};

function writeDialog() {
    showDialog("ProfD\\writer\\writer_dialog.html", 500, 100, 750, 800, "Writer");
}

function toolStart(o) {
    var size, answer, number, protokoll;
    try {
        Writer.aktion = o.aktion || "ersetzen";
        Writer.suche = o.idSuche || "";
        Writer.ersetze = o.idErsetze || "";
        Writer.feldVon = o.idKategorie1 || "";
        Writer.feldBis = o.idKategorie2 || Writer.feldVon;
        Writer.bedingung1 = o.idBedingung1 || "";
        Writer.bedingung2Feld = o.idBedingung2Kat || "";
        Writer.bedingung2Text = o.idBedingung2Inhalt || "";
        Writer.regex = Writer.aktion === "ersetzen" && Writer.isTrue(o.idCheckboxSuche);
        Writer.regexBedingung1 = Writer.isTrue(o.regexBedingung1);
        Writer.regexBedingung2 = Writer.isTrue(o.regexBedingung2);
        Writer.wort = Writer.isTrue(o.wort);
        Writer.caseSensitive = Writer.isTrue(o.idCheckboxCase);
        Writer.fehler = [];
        Writer.bearbeitet = 0;
        Writer.protokollPfad = "";
        Writer.protokollDatei = "";
        if (Writer.regex) {
            new RegExp(Writer.suche);
        }
        if (Writer.aktion === "ersetzen" && (Writer.isTrue(o.idCheckboxEval) || Writer.isTrue(o.evaluiere))) {
            Writer.ersetze = eval('"' + Writer.ersetze + '"');
        }
        if (!Writer.configure()) {
            return;
        }
        if (Writer.aktion === "ergaenzen") {
            Writer.suche = o.idWennText || "";
            Writer.feldVon = o.idWennKat || "";
            Writer.ersetze = o.idDannText || "";
            Writer.feldBis = o.idDannKat || "";
        } else if (Writer.aktion === "loeschen") {
            Writer.suche = o.idLoescheText || "";
            Writer.feldVon = o.idLoescheKat || "";
            Writer.feldBis = Writer.feldVon;
        }
        if (Writer.level(Writer.feldVon) !== Writer.level(Writer.feldBis)) {
            messageBox("Suche und Ersetze", "Die verwendeten Felder gehoeren zu unterschiedlichen Ebenen.", "error-icon");
            return;
        }

        if (!Writer.allowed() && Writer.level(Writer.feldVon) === "0") {
            answer = utility.newPrompter().confirmEx("Suche und Ersetze", Writer.config.notice + "\n\nWeitermachen?", "Ja", "Nein", "", "", false);
            if (answer !== 0) {
                return;
            }
        }
        size = parseInt(activeWindow.getVariable("P3GSZ"), 10);
        answer = utility.newPrompter().confirmEx("Suche und Ersetze", "Wollen Sie jetzt alle " + size + " Datensaetze bearbeiten?", "Ja", "Nein", "", "", false);
        if (answer !== 0) {
            return;
        }
        protokoll = Writer.isTrue(o.idCheckboxProtokoll);
        if (protokoll && !Writer.startLog()) {
            return;
        }
        for (number = 1; number <= size; number += 1) {
            activeWindow.command("\\too " + number, false);
            if (protokoll && !Writer.writeLog(activeWindow.getVariable("P3CLIP"))) {
                return;
            }
            if (Writer.level(Writer.feldVon) === "2") {
                Writer.editExemplare();
            } else {
                Writer.editMainOrLocal();
            }
        }
        //activeWindow.command("\\too k", false);
        if (Writer.fehler.length > 0) {
            Writer.writeErrors();
        }
        utility.sentDataToDialog(Writer.bearbeitet + " Datensaetze bearbeitet. " + Writer.fehler.length + " Fehler." + (Writer.protokollPfad ? "\nProtokoll: " + Writer.protokollPfad : ""));
    } catch (error) {
        messageBox("Suche und Ersetze", "Fehler: " + (error.description || error.message || error), "error-icon");
    }
}

Writer.isTrue = function (value) {
    return value === true || value === "true" || value === 1 || value === "1";
};

Writer.configurations = {
    K10plus: {
        eln: "1999|2012|2013|7777",
        user: "g9051|g6723",
        local: "208[0-9]|3433|348[0-9]|354[0-9]|471[0-9]|476[34]|4790|60[0-9xX][0-9xX]|61[0-9]|6110|65[0-9xX][0-9xX]|9000",
        exemplar: "48[0-9][0-9]|6600|67[0-9xX][0-9xX]|68[0-9xX][0-9xX]|E[0-9xX][0-9xX][0-9xX]|71[0-4][0-9]|7200|73[0-9][0-9]|781[0-3]|8[0-6][0-9][0-9]",
        notice: "Die bibliographische Ebene darf nur von der Verbundzentrale bearbeitet werden."
    },
    DNB: {
        eln: "7777|8007|8009|9001|9006|9002|6666|4065",
        user: "6001|6005|6199|6099|6004|6207|6257",
        local: "",
        exemplar: "E[0-9][0-9][0-9]|480[012]|4820|4822|6700|70[0-9xX][0-9xX]|710[0-9]|7120|713[0345678]|714[0-9]|715[09]|7[89]00|8001|803[12345]|8[12]00|844[89]|846[567]|8510|859[45678]",
        notice: "Die bibliographische Ebene darf nur von der Zentralredaktion bearbeitet werden."
    }
};

Writer.configure = function () {
    var database = activeWindow.getVariable("P3GCN");
    if (!this.configurations.hasOwnProperty(database)) {
        messageBox("Suche und Ersetze", "Unbekannte Datenbank.", "error-icon");
        return false;
    }
    this.config = this.configurations[database];
    return true;
};

Writer.level = function (field) {
    if (this.config.local && new RegExp(this.config.local).test(field)) {
        return "1";
    }
    if (this.config.exemplar && new RegExp(this.config.exemplar).test(field)) {
        return "2";
    }
    return "0";
};

Writer.allowed = function () {
    var library = new RegExp(this.config.eln).test(activeWindow.getVariable("P3GUL"));
    var user = new RegExp(this.config.user).test(activeWindow.getVariable("P3GUK"));
    return library || user;
};

Writer.editMainOrLocal = function () {
    var material = activeWindow.materialCode, messages, collection, i;
    if (!this.allowed() && this.level(this.feldVon) === "0" && material !== "Te" && material !== "Td") {
        this.recordError("Nur Td- und Te-Saetze duerfen bearbeitet werden.");
        activeWindow.simulateIBWKey("FE");
        return;
    }
    activeWindow.command(this.level(this.feldVon) === "1" ? "\\mut l" : "\\mut", false);
    if (activeWindow.status === "ERROR" || !activeWindow.title) {
        messages = "Bearbeitungsmodus konnte nicht geoeffnet werden.";
        collection = utility.messages();
        for (i = 0; i < collection.count; i += 1) {
            messages += " " + collection.item(i).text;
        }
        this.recordError(messages);
        return;
    }
    this.editTitle();
};

Writer.editExemplare = function () {
    var matches = (activeWindow.getVariable("P3CLIP") || "").match(/\n(E[0-9][0-9][0-9])/g), i, number;
    if (!matches) {
        return;
    }
    for (i = 0; i < matches.length; i += 1) {
        number = matches[i].substring(3, 5);
        activeWindow.command("\\mut e" + number, false);
        if (activeWindow.status === "OK") {
            this.editTitle();
        }
    }
};

Writer.editTitle = function () {
    if (this.aktion === "ersetzen") {
        this.replaceFields();
    } else if (this.aktion === "ergaenzen") {
        this.addFields();
    } else {
        this.deleteFields();
    }
    activeWindow.simulateIBWKey("FR");
    this.countResult();
};

Writer.replaceFields = function () {
    var title = activeWindow.title, lines, line, tag, field, replaced, regex, conditionRegex;
    title.endOfBuffer(false);
    lines = title.currentLineNumber;
    title.startOfBuffer(false);
    regex = this.regex ? new RegExp(this.suche, "g" + (this.caseSensitive ? "" : "i")) : null;
    conditionRegex = this.regexBedingung1 && this.bedingung1 ? new RegExp(this.bedingung1, this.caseSensitive ? "" : "i") : null;
    for (line = 1; line <= lines; line += 1) {
        tag = title.tag;
        if (tag > this.feldBis) {
            break;
        }
        if (tag >= this.feldVon && tag <= this.feldBis && this.conditionMatches(conditionRegex)) {
            title.startOfField(false);
            if (regex) {
                field = title.currentField;
                replaced = field.replace(regex, this.ersetze);
                if (replaced !== field) {
                    title.endOfField(true);
                    title.insertText(replaced);
                }
            } else {
                while (title.find(this.suche, this.caseSensitive, true, this.wort)) {
                    title.insertText(this.ersetze);
                }
            }
        }
        title.endOfField(false);
        title.lineDown(1, false);
    }
};

Writer.conditionMatches = function (conditionRegex) {
    var title = activeWindow.title, field, index, condition;
    if (!this.bedingung1 && !this.bedingung2Feld) {
        return true;
    }
    if (this.bedingung1) {
        if (conditionRegex) {
            field = title.currentField;
            if (conditionRegex.test(field)) {
                return true;
            }
        } else if (title.find(this.bedingung1, this.caseSensitive, true, this.wort)) {
            return true;
        }
    }
    if (!this.bedingung2Feld) {
        return false;
    }
    var regBedingung2 = this.regexBedingung2 ? new RegExp(this.bedingung2Text, this.caseSensitive ? "" : "i") : null;
    index = 0;
    do {
        field = title.findTag(this.bedingung2Feld, index, true, false, false);
        if (field === "") {
            break;
        }
        condition = regBedingung2 ? regBedingung2.test(field) : field.indexOf(this.bedingung2Text) !== -1;
        if (condition) {
            return true;
        }
        index += 1;
    } while (true);
    return false;
};

Writer.addFields = function () {
    var title = activeWindow.title, lines, line, content;
    title.endOfBuffer(false);
    lines = title.currentLineNumber;
    title.startOfBuffer(false);
    for (line = 1; line <= lines; line += 1) {
        if (title.tag === this.feldVon) {
            content = title.currentField.substring(title.tag.length);
            if (content.indexOf(this.suche) !== -1) {
                title.endOfField(false);
                title.insertText("\n" + this.feldBis + " " + this.ersetze);
            }
        }
        title.endOfField(false);
        title.lineDown(1, false);
    }
};

Writer.deleteFields = function () {
    var title = activeWindow.title, lines, line;
    title.endOfBuffer(false);
    lines = title.currentLineNumber;
    title.startOfBuffer(false);
    for (line = 1; line <= lines; line += 1) {
        if (title.tag === this.feldVon && title.find(this.suche, this.caseSensitive, true, this.wort)) {
            title.deleteLine(1);
            lines -= 1;
        } else {
            title.endOfField(false);
            title.lineDown(1, false);
        }
    }
};

Writer.countResult = function () {
    var messages = "", collection = utility.messages(), i;
    for (i = 0; i < collection.count; i += 1) {
        messages += collection.item(i).text;
    }
    if (activeWindow.status === "ERROR") {
        this.recordError(messages);
        activeWindow.simulateIBWKey("FE");
    } else if (/OK|Warnung/.test(messages)) {
        this.bearbeitet += 1;
    }
};

Writer.recordError = function (message) {
    this.fehler.push("PPN: " + activeWindow.getVariable("P3GPP") + " / Meldung: " + message);
};

Writer.startLog = function () {
    var output = utility.newFileOutput(), name = "listen\\" + this.timestamp() + "_Protokoll.txt";
    output.setTruncate(true);
    if (!output.createSpecial("ProfD", name)) {
        messageBox("Suche und Ersetze", "Protokolldatei konnte nicht erstellt werden: " + name, "error-icon");
        return false;
    }
    if (!output.write("Datensaetze vor der Bearbeitung:\r\n\r\n")) {
        output.close();
        messageBox("Suche und Ersetze", "Protokolldatei konnte nicht beschrieben werden: " + name, "error-icon");
        return false;
    }
    this.protokollPfad = output.getPath();
    output.close();
    if (!this.protokollPfad) {
        messageBox("Suche und Ersetze", "Pfad der Protokolldatei konnte nicht ermittelt werden: " + name, "error-icon");
        return false;
    }
    this.protokollDatei = name;
    return true;
};

Writer.writeLog = function (record) {
    var output;
    if (!record) {
        messageBox("Suche und Ersetze", "Datensatz konnte nicht fuer das Protokoll gelesen werden. Bearbeitung abgebrochen.", "error-icon");
        return false;
    }
    output = utility.newFileOutput();
    output.setTruncate(false);
    if (!output.createSpecial("ProfD", this.protokollDatei)) {
        messageBox("Suche und Ersetze", "Protokolldatei konnte nicht geoeffnet werden: " + this.protokollDatei, "error-icon");
        return false;
    }
    if (!output.write(record + "\r\n-----------------------------------------------------------------------------\r\n")) {
        output.close();
        messageBox("Suche und Ersetze", "Protokolldatei konnte nicht beschrieben werden: " + this.protokollDatei, "error-icon");
        return false;
    }
    output.close();
    return true;
};

Writer.writeErrors = function () {
    var output = utility.newFileOutput(), name = "listen\\" + this.timestamp() + "_Fehler.txt";
    output.createSpecial("ProfD", name);
    output.setTruncate(true);
    output.write(this.fehler.join("\r\n"));
    output.close();
};

Writer.timestamp = function () {
    var date = new Date();
    function pad(value) { return value < 10 ? "0" + value : value; }
    return date.getFullYear() + "_" + pad(date.getMonth() + 1) + pad(date.getDate()) + pad(date.getHours()) + pad(date.getMinutes()) + pad(date.getSeconds());
};
