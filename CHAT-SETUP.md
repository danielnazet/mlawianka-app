# Czat akademii

## Wdrożenie

Migracje są niedestrukcyjne i nie usuwają istniejących rozmów ani wiadomości.
Po wdrożeniu aplikacji uruchom:

```bash
npx supabase db push --remote
```

Następnie uruchom aplikację ponownie. Nie używaj nowej migracji do archiwizacji
wiadomości ani do konfiguracji eksportu płatności; te obszary są niezależne.

## Model danych

- `chat_conversations` przechowuje rozmowy bezpośrednie i wspólny czat sztabu.
- `chat_members` łączy konto z rozmową i przechowuje `last_read_at`.
- `chat_messages` pozostaje chronologiczne i jest chronione przez RLS.
- `list_chat_inbox` zwraca wyłącznie dozwolone kontakty oraz podgląd, czas,
  identyfikator rozmowy i serwerowy `unread_count`.
- `mark_chat_read(conversation_id)` waliduje dostęp i aktualizuje wyłącznie
  rekord odczytu bieżącego użytkownika.

Istniejąca historia jest przy migracji traktowana jako przeczytana, aby nie
tworzyć zaległego, nieaktualnego licznika. Nowe wiadomości są liczone względem
`chat_members.last_read_at`. Wiadomość nadawcy jest automatycznie oznaczana jako
przeczytana przez trigger.

## Macierz rozmów

| Profil | Dozwoleni odbiorcy |
| --- | --- |
| Administrator | Wszystkie dozwolone profile kont i czat sztabu; profile dzieci wykluczone |
| Trener | Rodzice dzieci w swoich drużynach, samodzielni zawodnicy swoich drużyn, administratorzy i czat sztabu |
| Rodzic | Administratorzy oraz trenerzy drużyn przypisanych dzieci przez `parent_children` |
| Zawodnik z własnym kontem | Administratorzy oraz trener własnej drużyny |
| Legacy fan | Wyłącznie administrator |

Profil występujący jako dziecko w `parent_children` nie jest kontaktem.
Samodzielny zawodnik musi mieć autoryzowane konto i nie może być profilem
dziecka. `profiles.team_id` nie autoryzuje rodzica — źródłem relacji rodzica są
wyłącznie `parent_children`.

`get_or_create_direct_chat` ponownie wywołuje serwerową kontrolę `can_chat_with`
i w jednej transakcji tworzy parę `chat_members`. RLS ponownie sprawdza aktualną
relację przy odczycie i zapisie, więc stare członkostwo nie daje dostępu po
usunięciu relacji.

## Kontrola przed wydaniem

1. Rodzic widzi trenerów tylko drużyn swoich dzieci i administratorów.
2. Rodzic z legacy `profiles.team_id`, ale bez `parent_children`, nie widzi trenera tej drużyny.
3. Trener widzi rodziców i samodzielnych zawodników tylko przypisanych drużyn.
4. Profile dzieci nie pojawiają się w wyszukiwaniu kontaktów.
5. Legacy fan widzi wyłącznie administratora.
6. Odczyt jest zapisywany w bazie; ponowne uruchomienie aplikacji nie resetuje licznika.
7. Otwarta rozmowa pobiera najnowsze 50 wiadomości, a przycisk pozwala dociągać starsze partie.
8. Nowa wiadomość pojawia się przez Realtime, a otwarta rozmowa nie pokazuje własnego toasta.
