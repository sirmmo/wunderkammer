#!/usr/bin/env python3
"""Writes game/long.json, the long campaign's texts, from the tables below (kept here, in Python,
so that every card's title, text and fictional twin sit side by side and are easy to check):

    python3 tools/long-texts.py

The history cards (1851 to 2025) are dated facts, each with its source in SOURCES; the museum's
and the future's are the game's fiction about the player's own museum, never claims about real
objects or people. Placeholders: {work} {maker} {region} {place} {museum} {n} {price} {acquired}
{how} {claim} {url} {era} {from} {year} {lost}.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))

# ------------------------------------------------------------------------------------- history, 1851-2025
# Each: id -> (title, text, fiction title, fiction text). The texts are short and factual.
HISTORY = {}
SOURCES = {}

def h(id, title, text, ftitle, ftext, source=None):
    HISTORY[id] = {'title': title, 'text': text, 'fiction': {'title': ftitle, 'text': ftext}}
    if source:
        SOURCES[id] = source

exec(open(os.path.join(HERE, 'long-history.py')).read()) if os.path.exists(os.path.join(HERE, 'long-history.py')) else None

# ------------------------------------------------------------------------------------- the museum's fortunes
EVENTS = {
    'looted-offer': ('Papers that stop in the war years', 'A dealer offers {museum} {work}, cheaply. Its papers say nothing of where it was between the war\'s first years and its end.'),
    'claim-spoils': ('A letter about {work}', 'A letter from {region}: {work}, which {museum} took as spoils in {acquired}, belongs to the people it was taken from, and they ask for it back.'),
    'claim-colonial': ('A letter about {work}', 'A letter from {region}: {work} came to {museum} in {acquired}, under colonial rule. Those it was taken from ask for its return.'),
    'claim-looted': ('A claim for {work}', 'The heirs of a collector write to {museum}: {work}, bought in {acquired}, was taken from their family in the war. They ask for it back.'),
    'claim-gaps': ('An export licence never granted', 'The authorities of {region} write to {museum}: {work}, bought in {acquired}, left the country without the licence the law required. They ask for it back.'),
    'claim-real': ('A claim on record: {work}', '{claim} {museum} holds {work}. The request stands: see the source.'),
    'partner-loan': ('A loan from a partner', 'A museum that {museum} has returned works to lends it {work}, for two turns.'),
    'bombing': ('Bombs', 'Bombs fall on the city; {museum} kept its doors open, and its works were on the walls. {n} are lost.'),
    'exhibition-offer': ('A touring exhibition is offered', 'A touring exhibition is looking for a museum to show it. Lenders want climate control and insurance; the crowds would be large.'),
    'sponsor-offer': ('A sponsor', 'A company offers to sponsor {museum}: money every turn, and its name on the banners.'),
    'sponsor-protest': ('Protests in the galleries', 'Protesters in {museum}\'s galleries object to its sponsor\'s name on the banners. The newspapers are there too.'),
    'crowds': ('Too many visitors', '{museum}\'s rooms are crowded beyond what they hold well: the floors, the air, the works suffer. Timed tickets would limit the crowds, and the money they bring.'),
    'displays': ('Whose story the labels tell', 'Visitors and scholars ask whose voice {museum}\'s labels speak in, for the works it acquired under colonial rule. It could rewrite its displays with the communities the works come from.'),
    'storeroom-scandal': ('The storeroom\'s thousands', 'A newspaper counts the works in {museum}\'s storeroom that are never shown, and asks what they are for.'),
    'era-begins': ('{era}', 'A new age begins: {era}.'),
    'auction-result': ('Sold at auction', '{work} goes to {museum} for {price} gns.'),
    'rival-founded': ('{museum} is founded', '{museum} opens its doors, and enters the market.'),
    'tour-home': ('The exhibition comes home', '{museum}\'s touring exhibition is home: {n} works, with renown from every city it showed in.'),
    'lent-back-leaves': ('{work} leaves', '{work}, returned and lent back to {museum} for a time, goes home.'),
    'borrowed-leaves': ('{work} goes back', '{work}, lent to {museum}, goes back to its owners.'),
    'future-cuts': ('The grant is cut', 'The government cuts what it gives museums.'),
    'future-boom': ('Travel booms', 'Cheaper travel brings more visitors to every museum.'),
    'future-pandemic': ('An epidemic', 'A new disease keeps people at home; museums close their doors for months.'),
    'future-recovery': ('The visitors come back', 'The epidemic passes, and the visitors come back.'),
    'future-market': ('The art market soars', 'New collectors push prices up at every sale.'),
    'future-slump': ('The art market falls', 'A crisis in the markets brings the prices of art down.'),
    'future-heatwave': ('A summer of heat', 'A long heatwave: without climate control, {museum}\'s works crack and fade.'),
    'future-energy': ('The price of energy', 'Energy costs soar; {museum}\'s climate control is dear to run.'),
    'future-flood': ('Water in the storeroom', 'A storm floods {museum}\'s storeroom. The works there are moved in haste, and some are damaged.'),
    'future-law': ('A new law on restitution', 'A country passes a law asking for the works taken from it under colonial rule; its first letter is to {museum}, about {work}.'),
    'future-descendants': ('A letter from the descendants', 'The descendants of those who made {work} write to {museum}, and ask for it to come home.'),
    'future-digital': ('A digitisation offer', 'A technology company offers to digitise {museum}\'s collection at its own cost, in exchange for its images.'),
    'future-bequest': ('A great bequest', 'A collector leaves {museum} {n} works.'),
    'future-overtourism': ('Too many feet', 'Crowds wear {museum}\'s floors and stairs, faster than they can be mended.'),
    'future-volunteers': ('Volunteers', 'Volunteers and students help {museum}\'s conservators: the building and its works are better kept.'),
}

PROVENANCE = {
    'partnership': 'A partnership', 'borrowed': 'On loan to the museum', 'looted': 'Looted in a war',
}

RULES = {}
for name, label in [('wardens', 'Wardens and cleaning (works hung)'), ('storeroom', 'The storeroom'), ('fabric', 'The fabric of the wings'), ('crew', 'Expeditions\' wages')]:
    RULES[name] = label
    for y in (1850, 1914, 1945, 1970, 2000):
        RULES[f'{name}-{y}'] = label

PROJECTS = {
    'climate': {'name': 'Climate control', 'text': 'Steady air in every wing: conservation halves, crowds wear less, and lenders of touring exhibitions trust the museum.'},
    'digitise': {'name': 'Digitise the collection', 'text': 'Photograph and record every work: online visitors, a turn, for every work digitised.'},
    'open': {'name': 'Open access', 'text': 'Release the images of the works in the public domain, free for anyone to use (CC0): reputation now and every turn, and three times the online visitors. Works in copyright cannot be released.'},
    'shop': {'name': 'The museum shop', 'text': 'Postcards, catalogues and copies: a share of every visitor\'s money, less its staff.'},
    'timed': {'name': 'Timed tickets', 'text': 'No more visitors than the hung places hold well: the building and its works rest, and fewer tickets are sold.'},
    'tour': {'name': 'A touring exhibition', 'text': 'Send the most famous works hung on a tour of the world\'s museums: a fee each turn, insured by the borrowers, and renown and reputation when they are home. Their places stay empty meanwhile.'},
}

FIRSTS = {
    'project-climate': 'the first with climate control', 'project-digitise': 'the first to digitise its collection',
    'project-open': 'the first to release its images (open access)', 'project-shop': 'the first with a shop',
    'project-timed': 'the first with timed tickets', 'project-tour': 'the first to send an exhibition on tour',
    'exhibition': 'the first to host a touring exhibition', 'restitution': 'the first to answer a claim by returning (or sharing) a work',
}

ENDINGS = {
    'rank': [
        {'when': {'place': 1, 'reputationAtLeast': 60}, 'text': '{museum} retires first among the museums of its age, and trusted as well as admired.'},
        {'when': {'place': 1}, 'text': '{museum} retires first among the museums of its age; its rivals envy it, and some of them say so.'},
        {'when': {'place': 2}, 'text': '{museum} retires second only to {first}: a museum a traveller plans a journey around.'},
        {'when': {'placeAtLeast': 3}, 'text': '{museum} retires a museum of the second rank, behind {first}.'},
    ],
    'conduct': [
        {'when': {'returnedAtLeast': 3, 'reputationAtLeast': 60}, 'text': 'It is remembered for what it gave back as much as for what it kept.'},
        {'when': {'spoilsAtLeast': 3}, 'text': 'Its spoils are still on its walls, and still asked for.'},
        {'when': {'reputationAtLeast': 70}, 'text': 'Its name stands for care and honest dealing.'},
        {'when': {}, 'text': 'Its name is a museum\'s name, neither praised nor blamed.'},
    ],
    'collection': [
        {'when': {'culturesAtLeast': 18}, 'text': 'Its {cultures} cultures make a world in its rooms.'},
        {'when': {}, 'text': 'Its collection holds {cultures} cultures.'},
    ],
    'building': [
        {'when': {'wingsAtLeast': 6}, 'text': 'Its {extra} wings are a city of their own.'},
        {'when': {'wingsAtLeast': 3}, 'text': 'It grew by {extra} wings.'},
        {'when': {}, 'text': 'It kept to the rooms it began with.'},
    ],
}

def main():
    events = dict(HISTORY)
    for k, (t, x) in EVENTS.items():
        events[k] = {'title': t, 'text': x}
    doc = {
        'about': 'The long campaign\'s texts, merged over campaign.json\'s: the history cards from 1851 to 2025 (each with its fictional twin, and its source in `sources`), the museum\'s fortunes, the future\'s issues, the projects, the firsts. Written by tools/long-texts.py.',
        'events': events,
        'sources': SOURCES,
        'provenance': PROVENANCE,
        'rules': RULES,
        'projects': PROJECTS,
        'firsts': FIRSTS,
        'endings': ENDINGS,
    }
    with open(os.path.join(HERE, '..', 'game', 'long.json'), 'w') as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(f'game/long.json: {len(events)} cards, {len(SOURCES)} with sources')

main()
