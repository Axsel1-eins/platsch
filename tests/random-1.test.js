'use strict';
process.env.SAAT = String((Number(process.env.SAAT) || 1) * 10 + 1);      // jede Datei würfelt anders
require('./random')(2500);
