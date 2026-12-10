var aktiverTab = "ersetzen";
var inhaltGeaendert = false;

function setGeaendert() {
    inhaltGeaendert = true;
}

function openTab(event, panelId) {
    var panels = document.getElementsByClassName("tabcontent"),
        links = document.getElementsByClassName("tablinks"),
        i;
    for (i = 0; i < panels.length; i += 1) {
        panels[i].hidden = true;
    }
    for (i = 0; i < links.length; i += 1) {
        links[i].className = links[i].className.replace(" active", "");
    }
    document.getElementById(panelId).hidden = false;
    event.currentTarget.className += " active";
    if (panelId === "panelErgaenzen") {
        aktiverTab = "ergaenzen";
        document.getElementById("aktion").value = aktiverTab;
        document.getElementById("idWennKat").focus();
    } else if (panelId === "panelLoeschen") {
        aktiverTab = "loeschen";
        document.getElementById("aktion").value = aktiverTab;
        document.getElementById("idLoescheKat").focus();
    } else {
        aktiverTab = "ersetzen";
        document.getElementById("aktion").value = aktiverTab;
        document.getElementById("idSuche").focus();
    }
}

function onLoad() {
    document.getElementById("idSuche").focus();
    getValueOfVariable("P3GSZ").then(function (size) {
        document.getElementById("idHinweisSetsize").innerHTML = "Setgr&ouml;&szlig;e: " + size;
    }).catch(function (error) {
        document.getElementById("idHinweisSetsize").innerHTML = error;
    });
    document.getElementById("sucheErsetzeForm").addEventListener("input", setGeaendert);
}

function onCancel() {
    closeDialog();
}

function boolValue(id) {
    return document.getElementById(id).checked;
}

function valueOf(id) {
    return document.getElementById(id).value;
}

function fieldValue(id) {
    var value = valueOf(id);
    return value === "" ? "" : value;
}

function validField(value) {
    return value !== "" && (value.length === 3 || value.length === 4) && (!isNaN(value) || /^E[0-9][0-9][0-9]$/.test(value));
}

function validateForm() {
    var first = valueOf("idKategorie1"),
        last = valueOf("idKategorie2"),
        conditionField = valueOf("idBedingung2Kat"),
        conditionText = valueOf("idBedingung2Inhalt");
    if (aktiverTab === "ersetzen") {
        if (valueOf("idSuche") === "" || !validField(first) || (last !== "" && !validField(last))) {
            alert("Bitte Suche und mindestens ein g&uuml;ltiges Feld ausf&uuml;llen.");
            return false;
        }
        if (last !== "" && last.length !== first.length) {
            alert("Die Feldnummern m&uuml;ssen gleich lang sein.");
            return false;
        }
        if ((conditionField === "") !== (conditionText === "")) {
            alert("Bei Bedingung 2 bitte beide Felder oder keines ausf&uuml;llen.");
            return false;
        }
    } else if (aktiverTab === "ergaenzen") {
        if (!validField(valueOf("idWennKat")) || valueOf("idWennText") === "" || !validField(valueOf("idDannKat")) || valueOf("idDannText") === "") {
            alert("Bitte alle vier Felder vollst&auml;ndig ausf&uuml;llen.");
            return false;
        }
    } else if (!validField(valueOf("idLoescheKat")) || valueOf("idLoescheText") === "") {
        alert("Bitte beide Felder vollst&auml;ndig ausf&uuml;llen.");
        return false;
    }
    return true;
}

function formData() {
    return {
        aktion: aktiverTab,
        idSuche: fieldValue("idSuche"),
        idErsetze: fieldValue("idErsetze"),
        idKategorie1: fieldValue("idKategorie1"),
        idKategorie2: fieldValue("idKategorie2"),
        idBedingung1: fieldValue("idBedingung1"),
        idBedingung2Kat: fieldValue("idBedingung2Kat"),
        idBedingung2Inhalt: fieldValue("idBedingung2Inhalt"),
        idWennKat: fieldValue("idWennKat"),
        idWennText: fieldValue("idWennText"),
        idDannKat: fieldValue("idDannKat"),
        idDannText: fieldValue("idDannText"),
        idLoescheKat: fieldValue("idLoescheKat"),
        idLoescheText: fieldValue("idLoescheText"),
        regex: boolValue("idCheckboxSuche"),
        evaluiere: boolValue("idCheckboxEval"),
        regexBedingung1: boolValue("idCheckboxBedingungen1"),
        regexBedingung2: boolValue("idCheckboxBedingungen2"),
        wort: boolValue("idCheckboxWort"),
        caseSensitive: boolValue("idCheckboxCase"),
        protokoll: boolValue("idCheckboxProtokoll")
    };
}

function runWriterScript() {
    var inputs = document.getElementById("sucheErsetzeForm").querySelectorAll('input:not([type]), input[type="text"]'),
        values = [],
        i;
    // The OCLC helper collects form values synchronously without escaping backslashes.
    for (i = 0; i < inputs.length; i += 1) {
        values[i] = inputs[i].value;
        inputs[i].value = inputs[i].value.replace(/\\/g, "\\\\");
    }
    try {
        return runScript("toolStart");
    } finally {
        for (i = 0; i < inputs.length; i += 1) {
            inputs[i].value = values[i];
        }
    }
}

async function starteAktion(event) {
    if (event) {
        event.preventDefault();
    }
    if (!validateForm()) {
        return false;
    }
    try {
        var result = await runWriterScript();
        if (result) {
            document.getElementById("idErgebnis").hidden = false;
            document.getElementById("idErgebnis").textContent = result;
        }
    } catch (error) {
        alert("Fehler bei Suche/Ersetze: " + (error && error.message ? error.message : String(error)));
    }
    return false;
}

function allesZuruecksetzen() {
    var form = document.getElementById("sucheErsetzeForm"),
        elements = form.querySelectorAll("input"),
        i;
    for (i = 0; i < elements.length; i += 1) {
        if (elements[i].type === "checkbox") {
            elements[i].checked = false;
        } else {
            elements[i].value = "";
        }
    }
    document.getElementById("idErgebnis").hidden = true;
    inhaltGeaendert = false;
}
