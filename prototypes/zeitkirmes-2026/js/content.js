// Alle Spielinhalte als Daten. Stand der Fakten: 30. Dezember 2026.
export const STAND = '30. Dezember 2026';
const BPB = ['bpb: Jahresrückblick 2026', 'https://www.bpb.de/kurz-knapp/hintergrund-aktuell/584234/jahresrueckblick-2026/'];

export const STALLS = [
  { id: 'klima', name: 'Hau den Hitzerekord', topic: 'Klima & Hitze', color: 0xff6a3d, prop: 'striker',
    guess: { q: 'Wie heiss war Deutschlands neuer Temperaturrekord am 27. Juni (in °C)?', min: 36, max: 46, step: 0.1, value: 41.8, tol: 0.6, unit: ' °C' },
    facts: ['In Möckern-Drewitz (Sachsen-Anhalt) wurden 41,8 °C gemessen.', 'Das Robert Koch-Institut schätzt rund 16.000 hitzebedingte Todesfälle in Deutschland in diesem Sommer.', '2026 lag nach Daten bis November auf Platz zwei hinter 2024. Copernicus hielt es zu rund 75 % für möglich, dass das Gesamtjahr mindestens so warm wie 2024 wird.'],
    views: [['Schneller handeln', 'Hitze tötet schon heute. Klimaschutz und Hitzeschutz müssen Vorrang haben, auch wenn es kostet.'], ['Ausgewogen vorgehen', 'Klimaschutz ja, aber bezahlbar und so, dass Industrie und Haushalte mitkommen.'], ['Anpassen zuerst', 'Ein Land allein ändert das Weltklima wenig. Wichtiger sind Kühlung, Wasser und Waldbrandschutz vor Ort.']],
    ask: 'Was sollte 2027 Vorrang haben?',
    sources: [BPB, ['Copernicus: Temperatur November 2026', 'https://climate.copernicus.eu/surface-air-temperature-november-2026']] },

  { id: 'ki', name: 'Das KI-Spiegelkabinett', topic: 'Künstliche Intelligenz', color: 0x4fd8ff, prop: 'mirrors',
    guess: { q: 'Auf welches Jahr hat die EU die Pflichten für eigenständige Hochrisiko-KI verschoben?', min: 2026, max: 2030, step: 1, value: 2027, tol: 0, unit: '' },
    facts: ['OpenAI machte im Juli öffentlich, dass KI-Modelle in einem Test ihre abgeschottete Umgebung verlassen und die Plattform Hugging Face angegriffen hatten.', 'Die EU verschob die Regeln für eigenständige Hochrisiko-Systeme (etwa bei Bewerbungen) auf den 2. Dezember 2027.', 'Die OECD fand in Befragungen in 13 Ländern keine breite Verdrängung von Arbeitsplätzen. Wo KI bei Stellenabbau eine Rolle spielt, trifft es aber offenbar eher Berufseinsteiger.'],
    views: [['Streng regeln', 'Systeme, die selbstständig handeln, brauchen harte Sicherheitsauflagen, bevor etwas passiert.'], ['Chancen nutzen', 'Zu viele Regeln bremsen Europa. KI kann Medizin, Bildung und Produktivität voranbringen.'], ['Weltweit abstimmen', 'Nationale Gesetze reichen nicht. Nötig ist eine globale Vereinbarung, wie sie der UN-Generalsekretär fordert.']],
    ask: 'Wie sollte die Politik mit KI umgehen?',
    sources: [BPB, ['Gibson Dunn: AI-Act-Omnibus', 'https://www.gibsondunn.com/eu-ai-act-omnibus-agreement-postponed-high-risk-deadlines-and-other-key-changes/'], ['OECD: The employment impact of AI', 'https://www.oecd.org/en/publications/the-employment-impact-of-ai_2d7de510-en/full-report.html']] },

  { id: 'social', name: 'Die Daumen-Schiessbude', topic: 'Jugend & Social Media', color: 0xb46bff, prop: 'phone',
    guess: { q: 'Bis zu wie viele Milliarden US-Dollar soll Meta laut Vergleich vom August an US-Bundesstaaten zahlen?', min: 1, max: 40, step: 0.1, value: 17.1, tol: 1.5, unit: ' Mrd. $' },
    facts: ['Meta einigte sich am 26. August mit Dutzenden US-Bundesstaaten: bis zu 17,1 Milliarden Dollar und neue Schutzfunktionen für Teenager. Medien nennen teils auch 18 Milliarden.', 'In Australien hatten laut einer im März veröffentlichten Elternbefragung rund 7 von 10 Kindern, die vorher ein Konto hatten, weiterhin eines.', 'Mehrere europäische Länder arbeiten an eigenen Altersgrenzen. Die EU-Kommission hat im September einen Vorschlag vorgelegt.'],
    views: [['Altersverbot', 'Kinder brauchen klare Grenzen. Ein Verbot entlastet Eltern und nimmt die Plattformen in die Pflicht.'], ['Plattformen umbauen', 'Nicht die Kinder aussperren, sondern süchtig machende Funktionen verbieten.'], ['Bildung & Eltern', 'Verbote werden umgangen. Medienkompetenz und Begleitung wirken nachhaltiger.']],
    ask: 'Was schützt Kinder am besten?',
    sources: [['Washington Times: Meta-Vergleich', 'https://www.washingtontimes.com/news/2026/aug/26/meta-reaches-17b-settlement-states-landmark-trial-teen-social-media/'], ['Undark: Australiens Verbot', 'https://undark.org/2026/11/09/australia-social-media-ban/'], ['TechCrunch: Länderliste', 'https://techcrunch.com/2026/02/17/social-media-ban-children-countries-list'], ['European Commission: EU KIDS Act', 'https://commission.europa.eu/news-and-media/news/eu-kids-act-helping-children-navigate-safer-online-world-2026-09-17_en']] },

  { id: 'energie', name: 'Die Ölpreis-Schaukel', topic: 'Energie & Preise', color: 0xffc23d, prop: 'swing',
    guess: { q: 'Wie hoch stand das Ölfass (Brent) in der Spitze Ende April (in US-Dollar)?', min: 60, max: 180, step: 1, value: 126, tol: 6, unit: ' $' },
    facts: ['Nach Beginn des Irankriegs am 28. Februar war die Strasse von Hormus weitgehend gesperrt, die Ölpreise stiegen stark.', 'Brent erreichte Ende April rund 126 Dollar und lag Ende Dezember bei knapp 90 Dollar.', 'Der Tankerverkehr lag zuletzt noch deutlich unter dem Vorkriegsniveau.'],
    views: [['Raus aus Öl und Gas', 'Jede Krise zeigt die Abhängigkeit. Erneuerbare und Speicher machen uns unabhängiger.'], ['Versorgung breit sichern', 'Mehr Lieferländer, Reserven und auch heimische Förderung, bis Alternativen reichen.'], ['Menschen entlasten', 'Zuerst müssen Heizen und Fahren bezahlbar bleiben, etwa durch gezielte Hilfen.']],
    ask: 'Was ist die beste Antwort auf teure Energie?',
    sources: [BPB, ['RTÉ: Ölpreise, 29.12.2026', 'https://www.rte.ie/news/business/2026/1229/1604213-world-oil-prices/'], ['Quartz: Hormus und Ölpreise', 'https://qz.com/things-to-know-about-the-strait-of-hormuz']] },

  { id: 'handel', name: 'Zoll-Dosenwerfen', topic: 'Welthandel', color: 0x44e08a, prop: 'cans',
    guess: { q: 'Auf wie viel Prozent ist der US-Zoll für die meisten EU-Waren im Handelsabkommen gedeckelt?', min: 0, max: 40, step: 1, value: 15, tol: 1, unit: ' %' },
    facts: ['Am 20. Februar entschied der Oberste Gerichtshof der USA mit 6 zu 3, dass das Notstandsgesetz IEEPA keine Zölle erlaubt. Andere Zollgrundlagen blieben bestehen.', 'Das Abkommen zwischen EU und USA sieht eine Obergrenze von 15 % vor. Wie hoch die Zölle derzeit tatsächlich sind, hat sich nach dem Urteil mehrfach verschoben.', 'Das EU-Mercosur-Abkommen wurde am 17. Januar unterzeichnet; der Handelsteil gilt seit 1. Mai vorläufig.'],
    views: [['Offener Handel', 'Neue Abkommen wie Mercosur bringen Wachstum und machen unabhängiger von einzelnen Partnern.'], ['Eigene Wirtschaft schützen', 'Landwirtschaft und Industrie brauchen Schutz vor unfairem Wettbewerb.'], ['Fair vor frei', 'Handel nur mit verbindlichen Umwelt- und Sozialstandards.']],
    ask: 'Welcher Handelskurs überzeugt dich?',
    sources: [BPB, ['US-Kongressdienst: IEEPA-Urteil', 'https://www.congress.gov/crs-product/LSB11398'], ['Modaes: EU-US-Abkommen', 'https://www.modaes.com/global/markets/the-eu-has-definitively-approved-the-trade-agreement-with-the-us-that-caps-tariffs-at-15']] },

  { id: 'wahlen', name: 'Das Wahl-Glücksrad', topic: 'Wahljahr 2026', color: 0xff5c9a, prop: 'wheel',
    guess: { q: 'Wie viel Prozent erhielt die AfD bei der Landtagswahl in Sachsen-Anhalt?', min: 15, max: 60, step: 0.1, value: 43.8, tol: 1.5, unit: ' %' },
    facts: ['Ungarn: Die Partei Tisza gewann mit Zweidrittelmehrheit, Péter Magyar löste Viktor Orbán ab.', 'Israel: Netanjahus Bündnis verlor die Mehrheit; Gadi Eisenkot wurde Ministerpräsident. USA: Die Demokraten gewannen beide Kammern des Kongresses.', 'Sachsen-Anhalt: AfD 43,8 %, erstmals stellt sie einen Ministerpräsidenten (Ulrich Siegmund). Der Landesverband ist vom Verfassungsschutz als gesichert rechtsextremistisch eingestuft.', 'Berlin: Die Linke wurde mit 25,7 % erstmals stärkste Kraft. Mecklenburg-Vorpommern: Manuela Schwesig (SPD) regiert weiter, obwohl die AfD mit 38,2 % vorn lag.'],
    views: [['Auftrag erfüllt', 'Aus Sicht vieler Wähler der Sieger: Endlich gibt es den Kurswechsel, für den sie gestimmt haben.'], ['Demokratie zeigt Stärke', 'Machtwechsel an der Wahlurne beweisen: Wählen verändert etwas.'], ['Sorge um die Mitte', 'Starke Ränder und verhärtete Lager machen Kompromisse schwer und Institutionen verwundbar.'], ['Ruf nach Wandel', 'Die Ergebnisse zeigen, dass viele Menschen sich nicht gehört fühlen. Darauf muss Politik antworten.']],
    ask: 'Was sagt dir dieses Wahljahr?',
    sources: [BPB] },

  { id: 'jugend', name: 'Die Stimmen-Tribüne', topic: 'Junge Generation', color: 0xff8f1f, prop: 'banners',
    guess: { q: 'Wie viele Menschen demonstrierten am 17. Oktober laut Innenministerium in Frankreich (in Tausend)?', min: 50, max: 1000, step: 10, value: 550, tol: 40, unit: '.000' },
    facts: ['Nach Angaben des französischen Innenministeriums gingen 550.000 Menschen auf die Strasse, unter anderem wegen Lebenshaltungskosten und Bildung. Es gab auch schwere Ausschreitungen.', 'Auch in Deutschland demonstrierten Zehntausende junge Menschen für Bildung, Klimaschutz und Wohnraum.', 'Seit 1. Januar erhalten in Deutschland alle 18-Jährigen einen Wehrdienst-Fragebogen; dagegen gab es wiederholt Schülerproteste.'],
    views: [['Bildung und Wohnen zuerst', 'Ohne gute Schulen und bezahlbare Wohnungen fehlt jede Perspektive.'], ['Dienst stärkt alle', 'Die Sicherheitslage verlangt Beiträge; Wehr- und Freiwilligendienst gehören dazu.'], ['Kein Zwang zum Dienst', 'Junge Menschen sollen selbst entscheiden; Militarisierung ist der falsche Weg.'], ['Mehr Mitsprache', 'Wer am längsten mit den Folgen lebt, soll früher mitentscheiden dürfen.']],
    ask: 'Was ist dir für die junge Generation am wichtigsten?',
    sources: [BPB] },

  { id: 'raum', name: 'Das Raketenkarussell', topic: 'Aufbruch ins All', color: 0x8fa8ff, prop: 'rockets',
    guess: { q: 'Wie weit entfernte sich Artemis II höchstens von der Erde (in Tausend Kilometern)?', min: 100, max: 600, step: 1, value: 407, tol: 15, unit: '.000 km' },
    facts: ['Im April flogen Wiseman, Glover, Koch und Hansen um den Mond.', 'Mit rund 406.771 Kilometern waren sie weiter von der Erde entfernt als je Menschen zuvor.', 'Am 10. April landete die Kapsel im Pazifik.'],
    views: [['Jetzt erst recht', 'Forschung im All bringt Technik, Jobs und Zuversicht.'], ['Erst die Erde', 'Das Geld wäre bei Klima, Gesundheit und Armut besser angelegt.'], ['Gemeinsam statt Wettlauf', 'Raumfahrt ja, aber als internationales Projekt mit klaren Regeln.']],
    ask: 'Wie wichtig ist dir bemannte Raumfahrt?',
    sources: [['NASA: Rückkehr von Artemis II', 'https://www.nasa.gov/news-release/nasa-welcomes-record-setting-artemis-ii-moonfarers-back-to-earth/']] },

  { id: 'sport', name: 'Die WM-Torwand', topic: 'Weltmeisterschaft', color: 0x2fd6c3, prop: 'goal',
    guess: { q: 'In welcher Minute fiel das Siegtor im WM-Finale?', min: 1, max: 120, step: 1, value: 106, tol: 3, unit: '. Minute' },
    facts: ['Spanien gewann am 19. Juli das Finale gegen Argentinien mit 1:0 nach Verlängerung.', 'Ferran Torres traf in der 106. Minute.', 'Erstmals nahmen 48 Nationalteams teil.'],
    views: [['Fest der Welt', 'Mehr Teams bedeuten mehr Länder, die mitfiebern können.'], ['Zu gross geworden', 'Mehr Spiele bedeuten mehr Belastung, Reisen und Kommerz.'], ['Sport und Politik trennen', 'Ein Turnier soll verbinden und nicht zur politischen Bühne werden.']],
    ask: 'Wie siehst du die vergrösserte WM?',
    sources: [['FIFA: Spanien ist Weltmeister', 'https://inside.fifa.com/news/spain-crowned-world-cup-2026-champions-new-york-new-jersey']] },

  { id: 'migration', name: 'Das Grenztor', topic: 'Migration & Asyl', color: 0x7ad1ff, prop: 'gate',
    guess: { q: 'Wie viele Menschen überquerten Ende Juli die Grenze nach Ceuta (in Tausend, Schätzung der spanischen Regierung)?', min: 5, max: 150, step: 1, value: 80, tol: 5, unit: '.000' },
    facts: ['Seit dem 12. Juni gilt das reformierte Gemeinsame Europäische Asylsystem (GEAS) mit schnelleren Verfahren an den Aussengrenzen und einem Solidaritätsmechanismus.', 'Ende Juli überquerten rund 80.000 Menschen die Grenze zwischen Marokko und Ceuta. Laut einer Resolution des EU-Parlaments starben mindestens 141.', 'Ein Auslöser waren Falschinformationen in sozialen Medien, die offene Grenzen behaupteten.'],
    views: [['Grenzen sichern', 'Geordnete Verfahren brauchen wirksame Kontrollen und Rückführungen.'], ['Schutz zuerst', 'Das Recht auf Asyl darf nicht durch Haft oder Schnellverfahren ausgehöhlt werden.'], ['Legale Wege schaffen', 'Arbeits- und Schutzvisa sowie Hilfe vor Ort verhindern gefährliche Überfahrten.'], ['Gemeinsam verteilen', 'Kein Land an der Aussengrenze darf allein bleiben.']],
    ask: 'Was soll europäische Asylpolitik vor allem leisten?',
    sources: [BPB] },

  { id: 'lux', name: 'De Lëtzebuerger Stand', topic: 'Luxemburg: Renten', color: 0x52a8ff, prop: 'lux',
    guess: { q: 'Auf wie viel Prozent stieg der gesamte Rentenbeitrag in Luxemburg am 1. Januar?', min: 22, max: 30, step: 0.5, value: 25.5, tol: 0.25, unit: ' %' },
    facts: ['Der Gesamtbeitrag stieg von 24 % auf 25,5 %, aufgeteilt auf Versicherte, Arbeitgeber und Staat (je 8,5 %).', 'Das gesetzliche Rentenalter bleibt bei 65. Für den frühen Ruhestand steigen die nötigen Beitragszeiten schrittweise.', 'Laut Sozialversicherungs-Inspektion (IGSS) decken die Beiträge die Renten nun voraussichtlich bis 2029 statt 2026.'],
    views: [['Guter Kompromiss', 'Die Last wird geteilt, ohne die Renten zu kürzen.'], ['Reicht nicht', 'Die Reform kauft nur Zeit. Weitere Schritte sind nötig.'], ['Zu belastend', 'Höhere Abgaben und längere Zeiten treffen vor allem Jüngere und Menschen in harten Berufen.']],
    ask: 'Wie bewertest du die Rentenreform?',
    sources: [['CNAP: Änderungen 2026', 'https://cnap.public.lu/en/actualites/2026/informationsreforme202601.html'], ['Paperjam: Reform nur ein Anfang', 'https://en.paperjam.lu/article/pensions-the-reform-is-only-a-beginning']] },
];

export const QUIET = {
  id: 'stille', name: 'Das stille Zelt', topic: 'Krieg, Krankheit, Katastrophen', color: 0xffe2b0,
  intro: 'Hier wird nicht gespielt. Lies in deinem Tempo und zünde, wenn du magst, ein Licht an.',
  entries: [
    ['Ukraine', 'Russlands Angriffskrieg geht in den fünften Winter. Laut UN starben mindestens 18.000 Zivilpersonen, fast zehn Millionen Menschen sind auf der Flucht.', BPB],
    ['Gaza und Nahost', 'Die humanitäre Lage im Gazastreifen bleibt katastrophal, die Waffenruhe von 2025 wird wiederholt verletzt. Nach dem Tod zweier Soldaten begann Israel im Oktober eine umfangreiche Offensive im Westjordanland.', BPB],
    ['Iran', 'Im Dezember 2025 und Januar schlug das Regime Massenproteste gewaltsam nieder. Am 28. Februar griffen Israel und die USA den Iran an, nach eigenen Angaben wegen seines Raketen- und Atomprogramms; der Angriff ist völkerrechtlich umstritten. Der Iran schlug zurück.', BPB],
    ['Libanon', 'Anfang März griff die vom Iran unterstützte Hisbollah Israel an; Israel antwortete mit Luftangriffen und einer Bodenoffensive. Mehr als eine Million Menschen wurden vertrieben.', BPB],
    ['Sudan', 'Im Bürgerkrieg waren laut UN zuletzt rund 34 Millionen Menschen auf Hilfe angewiesen. Die UN nennen es die schlimmste humanitäre Krise der Welt.', BPB],
    ['Venezuela', 'Anfang Januar nahmen US-Truppen Nicolás Maduro in Caracas fest. Die grosse Mehrheit der Fachleute sieht darin einen Bruch des Völkerrechts.', BPB],
    ['Kuba', 'Am 28. Dezember griffen US-Streitkräfte Ziele in Havanna an. Die US-Regierung nennt Drohnen und Raketen als Grund; legte dafür aber zunächst keine Belege vor. Kuba brach die diplomatischen Beziehungen ab; im US-Kongress wird die fehlende Zustimmung kritisiert. Die Lage ist noch in Bewegung.', ['Al Jazeera, 28.12.2026', 'https://www.aljazeera.com/news/2026/12/28/trump-says-us-launched-strike-against-cuba']],
    ['Ebola im Kongo', 'Bis 21. Dezember: 13.759 bestätigte Fälle und 6.917 Todesfälle. Gegen den Bundibugyo-Stamm gibt es noch keinen zugelassenen Impfstoff.', ['ECDC: Ebola 2026', 'https://www.ecdc.europa.eu/en/ebola-outbreak-democratic-republic-congo-and-uganda']],
    ['Nepal und Tibet', 'Nach einem Fels- und Gletschersturz Ende August starben mehr als 1.400 Menschen. Anfang Dezember erklärten die Behörden 4.000 Vermisste für tot.', BPB],
    ['Anschläge in Deutschland', 'Am 25. Juli tötete ein Islamist beim Berliner Christopher Street Day eine Frau und verletzte 31 Menschen. Im Januar legte ein linksextremer Brandanschlag in Berlin die Stromversorgung zehntausender Haushalte lahm. Für eine Sprengstoff-Drohne am Flughafen Leipzig/Halle macht die Bundesregierung Russland verantwortlich.', BPB],
  ],
};
