# Produkt i materiały biznesowe

Ten dokument rozdziela aktualnie zaimplementowany produkt od propozycji
handlowych. Ceny i modele poniżej są edytowalnymi założeniami komercyjnymi do
uzgodnienia przed ofertą, a nie danymi rynkowymi ani audytowaną kalkulacją.

## Przekaz produktu

GKS Strzegowo ma własny kanał aktualności, profil klubowy, terminarz, obsługę
relacji rodzic–dziecko, komunikację, powiadomienia, sponsorów oraz ręczny rejestr
składek. Produkt ogranicza komunikację rozproszoną między prywatnymi kanałami i
przenosi dane do kontrolowanego systemu z rolami i RLS.

Obietnice demo muszą odpowiadać stanowi kodu. Pełne rozróżnienie funkcji
gotowych i planowanych znajduje się w [ROADMAP.md](./ROADMAP.md).

## Produkt zaimplementowany

### Dla gościa i kibica

- publiczny kanał aktualności;
- artykuły, galerie, wyróżnienia, reakcje i linki wideo;
- prezentacja sponsorów i partnerów;
- publiczny dostęp do terminarza w zakresie dostępności obecnej wersji.

### Dla rodzica

- publiczna rejestracja konta rodzica;
- utworzenie profilu dziecka i relacji rodzic–dziecko;
- informacje i terminarz filtrowane według przypisanych grup;
- czat z administratorem i trenerami właściwych grup;
- preferencje powiadomień;
- miesięczne przypomnienie o zaległości ze składek, bez publikowania danych
  rodziny innym odbiorcom.

### Dla trenera i administratora

- zarządzanie meczami i treningami we właściwym zakresie grup;
- zarządzanie trenerami, zespołami i relacjami rodzic–dziecko;
- komunikacja bezpośrednia i czat sztabu;
- globalne lub grupowe powiadomienia push;
- zarządzanie aktualnościami i sponsorami;
- ręczny rejestr naliczeń i wpłat.

## Proponowany scenariusz prezentacji

1. Otwórz aplikację jako gość i pokaż aktualności, sponsorów oraz terminarz.
2. Pokaż przepływ rejestracji rodzica i utworzenie relacji z dzieckiem.
3. Przełącz się na rodzica, przedstaw filtrowanie grup i dopuszczone kontakty.
4. Pokaż czat, licznik nieprzeczytanych oraz oznaczanie odczytu.
5. Pokaż panel trenera tylko w zakresie przypisanej grupy.
6. W panelu administratora pokaż zarządzanie danymi, rejestrem składek i
   powiadomieniami.
7. Na końcu rozdziel produkt gotowy od modułów objętych ofertą rozszerzenia.

Nie demonstruj Orlika, cyklicznych treningów, frekwencji, płatności BLIK, eksportu
CSV/Excel, archiwum członków ani automatycznego importu z Facebooka jako funkcji
gotowych.

## Edytowalne założenia cenowe

Poniższe wartości zachowują historyczny model wyceny, ale przed każdą ofertą
należy je potwierdzić z klientem:

| Pozycja | Założenie handlowe |
| --- | ---: |
| Wdrożenie bazowe | 990 zł netto jednorazowo |
| Abonament | 390 zł netto / miesiąc przy 12 miesiącach |
| Płatność roczna | 3 900 zł netto / rok |
| Jednorazowy zakup z pierwszym rokiem wsparcia | 7 900 zł netto |
| Utrzymanie od kolejnego roku w modelu wykupu | 1 500 zł netto / rok |
| Prace custom / Time & Material | 150 zł netto / godzina |
| Moduł płatności online | 1 490 zł netto wdrożenia + 100 zł netto / miesiąc |
| Inny większy moduł | wycena po analizie, roboczo 1 200–2 500 zł netto |

Zakres abonamentu, czas wsparcia, terminy, polityka zmian i odpowiedzialność za
infrastrukturę muszą zostać zapisane w umowie. Nie należy gwarantować stałego
kosztu chmury, zysku sponsora ani pokrycia abonamentu przez sponsora.

### Płatności za składki

Aktualnie dostępny jest **ręczny rejestr składek**: naliczenia, wpłaty,
zależności i przypomnienia. Integracja z operatorem płatności, BLIK, szybki
przelew, karty, webhooki i automatyczne uzgadnianie transakcji są oddzielnym,
płatnym dodatkiem do zaprojektowania, zabezpieczenia i wyceny.

Przed ofertą modułu online należy potwierdzić operatora, prowizje, sposób
księgowania płatności, zwroty, chargeback, wymagania KYC i właściciela konta
płatniczego.

## Sponsoring

Prezentacja sponsorów jest funkcją wdrożoną. Pakiety, wyłączność, ceny, okresy,
liczba miejsc i gwarancja emisji należą do oferty klubu lub osobnej negocjacji.
Nie obiecuj efektów sprzedażowych ani „bezpłatnej aplikacji” bez podpisanego
modelu finansowania.

## Konkurencja i koszty chmury

**Do zweryfikowania przed ofertą:**

- bieżące ceny i zakresy konkurencyjnych systemów;
- prowizje operatorów płatności, SMS i platform marketplace;
- limity, ceny, backupy i warunki planów Supabase, Expo, Apple i Google;
- rynek i rzeczywiste koszty utrzymania dla przewidywanej liczby użytkowników;
- obowiązki podatkowe, umowne oraz związane z ochroną danych.

Nie kopiuj do oferty historycznych kwot konkurentów ani limitów chmury bez
datowanego źródła. Oblicz koszty konkretnego wdrożenia, bufor na obsługę i
koszty kont sklepowych osobno.

## Klauzule do uzgodnienia

- Abonament obejmuje wyłącznie jawnie wymieniony zakres utrzymania.
- Nowe moduły, integracje i dostosowania są wyceniane odrębnie.
- Poziom wsparcia, SLA i czas reakcji powinien być zdefiniowany w umowie.
- Klient i operator muszą uzgodnić retencję danych, backupy, dostęp
  administracyjny i odpowiedzialność za treści.
- Dokument może być częścią prezentacji, ale nie zastępuje oferty prawnej,
  umowy ani weryfikacji wymogów regulatorów.
