# The long campaign's history cards, 1851 to 2025 (read by tools/long-texts.py): for each, its
# title and text (sober, dated facts), its fictional twin for a history of chance, and a source.
# Every date was checked against the source given.

W = 'https://en.wikipedia.org/wiki/'

# ------------------------------------------------------------------------- the great museums
h('great-exhibition', 'The Great Exhibition',
  'On 1 May 1851 Queen Victoria opens the Great Exhibition of the Works of Industry of All Nations in the Crystal Palace in Hyde Park, London: six million visitors in five months, and the industrial arts of the world under glass.',
  'A palace of glass', 'In a palace of iron and glass the industries of every nation are shown together, and millions come to see them. Every city will want its own fair.',
  W + 'The_Great_Exhibition')
h('museum-of-manufactures', 'The Museum of Manufactures',
  'In 1852, with the Great Exhibition\'s profits and some of its objects, a Museum of Manufactures opens at Marlborough House in London: the beginning of what became the Victoria and Albert Museum, a museum of design to teach makers and the public.',
  'A museum to teach the makers', 'With the fair\'s profits a museum of the useful arts opens, so that makers and buyers may learn good design from the best of it.',
  W + 'Victoria_and_Albert_Museum')
h('perry-japan', 'Commodore Perry in Japan',
  'In July 1853 Commodore Matthew Perry\'s American squadron arrives at Uraga to demand that Japan open its ports; the treaties that follow end two centuries of seclusion, and Japan\'s arts begin to reach the West.',
  'Ports opened by force', 'Warships come to a country long closed to the world and force its ports open; its arts begin to reach the West.',
  W + 'Perry_Expedition')
h('indian-rebellion', 'The Indian Rebellion',
  'In 1857 sepoys of the East India Company rise in rebellion at Meerut; the fighting spreads across northern India until 1858, and the Company\'s rule passes to the British Crown.',
  'A rebellion in the east', 'Soldiers rise against the company that rules a great country in the east; the fighting lasts more than a year, and the travellers stay away.',
  W + 'Indian_Rebellion_of_1857')
h('summer-palace', 'The Summer Palace looted',
  'In October 1860, at the end of the Second Opium War, British and French troops loot the Old Summer Palace, the Yuanmingyuan, outside Beijing, and British troops burn it on Lord Elgin\'s order. Its treasures are carried off and sold in Europe for decades; dealers offer some to {museum}.',
  'A palace sacked', 'Foreign armies sack an emperor\'s pleasure palace and burn it; its treasures appear in the sale rooms of the West, and dealers offer some to {museum}.',
  W + 'Old_Summer_Palace')
h('salon-des-refuses', 'The Salon des Refusés',
  'In 1863, after the official Salon rejects thousands of works, Napoleon III allows the rejected to be shown in an exhibition of their own: the Salon des Refusés, where Manet\'s Le Déjeuner sur l\'herbe causes a scandal.',
  'The exhibition of the rejected', 'The academy rejects too many pictures, and the rejected are shown on their own: the public laughs, and some of the painters will be famous.',
  W + 'Salon_des_Refus%C3%A9s')
h('paris-exposition-1867', 'Japan at the Paris Exposition',
  'At the Exposition Universelle of 1867 in Paris, Japan exhibits for the first time at a world\'s fair; prints, lacquer and ceramics feed the taste the critics will call Japonisme.',
  'The arts of a far country', 'A far country shows its arts at a world\'s fair for the first time; prints and lacquer become the fashion.',
  W + 'Exposition_Universelle_(1867)')
h('suez-canal', 'The Suez Canal opens',
  'In November 1869 the Suez Canal opens between the Mediterranean and the Red Sea: the voyage from Europe to India and the East is shortened by thousands of miles.',
  'A canal between two seas', 'A canal is cut between two seas, and the voyage to the East is shorter by weeks.',
  W + 'Suez_Canal')
h('met-founded', 'The Metropolitan Museum of Art',
  'In April 1870 the Metropolitan Museum of Art is incorporated in New York, founded by citizens to bring art and art education to the American people; Boston\'s Museum of Fine Arts is founded the same year.',
  'A museum for a new world', 'Citizens of a great city across the ocean found a museum of art for their people, and their fortunes will fill it.',
  W + 'Metropolitan_Museum_of_Art')
h('franco-prussian-war', 'The Franco-Prussian War',
  'In July 1870 France declares war on Prussia; Paris is besieged that winter, and the war ends in 1871 with the German Empire proclaimed at Versailles.',
  'A war between neighbours', 'Two neighbouring powers go to war; a capital is besieged through a winter, and an empire is proclaimed in a palace.',
  W + 'Franco-Prussian_War')
h('impressionists', 'The first Impressionist exhibition',
  'In April 1874 a group of painters refused by the Salon, Monet, Renoir, Degas, Pissarro, Morisot and others, show their work together in the photographer Nadar\'s former studio in Paris; a critic mocks them as "Impressionists".',
  'Painters of light', 'A group of young painters shows its pictures of light and modern life on its own; a critic gives them a mocking name, which they keep.',
  W + 'Impressionism')
h('berlin-conference', 'The Berlin Conference',
  'From November 1884 to February 1885 the European powers meet in Berlin to set the rules for claiming African territory: the "Scramble for Africa" divides the continent among them.',
  'A continent divided', 'The powers of Europe meet around a table to divide a continent among themselves.',
  W + 'Berlin_Conference')
h('kodak', '"You press the button, we do the rest"',
  'In 1888 George Eastman sells the first Kodak camera, loaded with film for a hundred pictures and sent back to the factory to be developed: photography is everyone\'s.',
  'A camera for everyone', 'A maker sells a camera anyone can use: you press the button, they do the rest. Photography belongs to everyone now.',
  W + 'Kodak')
h('benin-1897', 'The sack of Benin City',
  'In February 1897 a British punitive expedition takes Benin City, burns it and deposes the Oba; thousands of bronzes, ivories and other royal works are taken as spoils and sold to pay for it, and reach the museums and dealers of Europe. Dealers offer some to {museum}.',
  'A royal city sacked', 'A punitive expedition takes a royal city in Africa and carries off its treasures, which are sold to pay for the expedition. Dealers offer some to {museum}.',
  W + 'Benin_Expedition_of_1897')
h('paris-exposition-1900', 'The Paris Exposition of 1900',
  'The Exposition Universelle of 1900 in Paris draws some fifty million visitors: Art Nouveau, moving pictures, and the new century on show.',
  'The fair of the new century', 'A world\'s fair greets the new century with its newest arts; tens of millions come.',
  W + 'Exposition_Universelle_(1900)')
h('mona-lisa-stolen', 'The Mona Lisa is stolen',
  'On 21 August 1911 the Mona Lisa is stolen from the Louvre by Vincenzo Peruggia, who had worked there; it is recovered in Florence in December 1913. Crowds come to see the empty wall.',
  'A famous picture stolen', 'A famous picture is stolen from a great museum; crowds come to look at the empty place on the wall.',
  W + 'Mona_Lisa')
h('armory-show', 'The Armory Show',
  'In February 1913 the International Exhibition of Modern Art opens in the 69th Regiment Armory in New York: Duchamp, Matisse and Picasso shock the American public, and modern art arrives.',
  'The modern art show', 'An exhibition of the newest European art shocks a great city across the ocean; modern art has arrived.',
  W + 'Armory_Show')

# ------------------------------------------------------------------------- the wars
h('first-world-war', 'The First World War',
  'In July and August 1914 the great powers of Europe go to war. Museums close galleries, send their staff to the front and move their treasures to cellars and safer places.',
  'The great war', 'The powers go to war with each other. Museums close their galleries and hide their treasures.',
  W + 'World_War_I')
h('evacuation-1914', 'Evacuate the collection?',
  'War has come. {museum} may pack its works and send them to safety, at a cost and with its galleries empty, or keep its doors open and take its chance.',
  'Evacuate the collection?', 'War has come. {museum} may pack its works and send them to safety, at a cost and with its galleries empty, or keep its doors open and take its chance.',
  W + 'World_War_I')
h('war-1916', 'The war goes on',
  'The war does not end by Christmas: in 1916 the battles of Verdun and the Somme last for months, and aircraft and airships bomb towns far behind the lines.',
  'The war goes on', 'The war goes on, year after year; aircraft bomb towns far from the front.',
  W + 'Battle_of_the_Somme')
h('russian-revolution', 'The Russian Revolution',
  'In 1917 revolution overthrows the Tsar, and in October the Bolsheviks take power; private and imperial collections are nationalised, and the Hermitage becomes a state museum.',
  'A revolution in the east', 'A revolution overthrows an empire; its palaces and collections become the state\'s.',
  W + 'Russian_Revolution')
h('armistice', 'The Armistice',
  'At eleven o\'clock on 11 November 1918 the armistice ends the fighting on the Western Front. Museums bring their works back.',
  'The guns fall silent', 'An armistice ends the fighting; the museums bring their works back to their walls.',
  W + 'Armistice_of_11_November_1918')
h('versailles', 'The Treaty of Versailles',
  'In June 1919 the Treaty of Versailles is signed. Among its clauses, Article 247 has Germany hand over the wings of the Ghent Altarpiece held in Berlin; they are returned to Belgium in 1920, and the altarpiece is whole again in Ghent.',
  'A peace treaty', 'The peace treaty makes the defeated return works of art, and an altarpiece divided for a century is whole again.',
  W + 'Ghent_Altarpiece')
h('tutankhamun-found', 'Tutankhamun\'s tomb',
  'In November 1922 Howard Carter finds the tomb of Tutankhamun in the Valley of the Kings, almost intact. Egypt keeps its treasures: the old rule of dividing finds with the excavators is ending.',
  'A king\'s tomb, intact', 'An archaeologist finds a young king\'s tomb with its treasures still in it; the country keeps them all, and the world goes mad for its ancient past.',
  W + 'Tomb_of_Tutankhamun')
h('moma-opens', 'The Museum of Modern Art',
  'In November 1929 the Museum of Modern Art opens in New York, a museum for the art of its own time.',
  'A museum of now', 'A museum opens for the art of its own time.',
  W + 'Museum_of_Modern_Art')
h('wall-street-crash', 'The Wall Street Crash',
  'In October 1929 the New York stock market crashes, and the Great Depression follows: collectors sell, prices collapse.',
  'A crash', 'The markets crash; collectors sell what they can, and the prices of art collapse with everything else.',
  W + 'Wall_Street_crash_of_1929')
h('hermitage-sales', 'The Hermitage sells',
  'In 1930 and 1931 the Soviet government sells masterpieces from the Hermitage for foreign currency; Andrew Mellon buys twenty-one paintings, later given to the National Gallery of Art in Washington.',
  'A state sells its pictures', 'A government short of money sells masterpieces from its national museum; collectors abroad buy them quietly.',
  W + 'Soviet_sale_of_Hermitage_paintings')
h('athens-charter', 'The Athens Charter',
  'In 1931 a conference in Athens adopts the Athens Charter for the Restoration of Historic Monuments: principles of conservation, respect for the original, and international cooperation.',
  'Rules for conservation', 'Experts from many countries agree on how old monuments and works should be cared for and restored.',
  W + 'Athens_Charter_(conservation)')
h('degenerate-art', '"Degenerate Art"',
  'In July 1937 the Nazi regime opens the "Entartete Kunst" exhibition in Munich to mock modern art; thousands of modern works are seized from German museums, and some are sold abroad.',
  'Art declared degenerate', 'A regime mocks modern art in an exhibition of shame and seizes thousands of works from its museums.',
  W + 'Degenerate_art')
h('lucerne-auction', 'The Lucerne auction',
  'On 30 June 1939 the Galerie Fischer in Lucerne auctions works seized from German museums as "degenerate": Picasso, Van Gogh, Gauguin, Klee. The proceeds go to the regime; some buyers stay away.',
  'A sale of seized works', 'Works seized from museums are auctioned abroad; the money goes to the regime that took them, and some buyers stay away.',
  W + 'Degenerate_art')
h('second-world-war', 'The Second World War',
  'On 1 September 1939 Germany invades Poland, and Britain and France declare war two days later. The Louvre\'s works, the Mona Lisa among them, have already been sent to the château of Chambord and beyond; the National Gallery\'s go to Wales.',
  'The second war', 'War again, across the world. Museums empty their galleries and send their works to castles, quarries and cellars.',
  W + 'World_War_II')
h('evacuation-1939', 'Evacuate the collection?',
  'War again. {museum} may pack its works and send them to safety, at a cost and with its galleries empty for years, or keep its doors open and take its chance.',
  'Evacuate the collection?', 'War again. {museum} may pack its works and send them to safety, at a cost and with its galleries empty for years, or keep its doors open and take its chance.',
  W + 'World_War_II')
h('occupation', 'Occupation and looting',
  'In 1940 Germany occupies France and the Low Countries. From July the Einsatzstab Reichsleiter Rosenberg seizes the collections of Jewish families and others in Paris, using the Jeu de Paume as its depot from November; looted works begin to reach the market.',
  'Occupation', 'An army occupies its neighbours and seizes collections, above all those of families it persecutes; looted works begin to reach the market.',
  W + 'Nazi_plunder')
h('seizures', 'Works seized',
  'The occupiers take {n} works from {museum}\'s galleries, {work} among them.',
  'Works seized', 'The occupiers take {n} works from {museum}\'s galleries, {work} among them.',
  W + 'Nazi_plunder')
h('picture-of-the-month', 'The Picture of the Month',
  'From March 1942 the National Gallery in London, its collection hidden in a Welsh slate quarry, brings back one picture a month for the public to see, in a gallery otherwise empty: the first is Titian\'s Noli me Tangere.',
  'One picture a month', 'A museum whose works are hidden brings back one picture a month for the public; people queue to see it.',
  W + 'National_Gallery')
h('monuments-men', 'The Monuments Men',
  'In 1943 the Allies set up the Monuments, Fine Arts, and Archives program: officers who protect monuments behind the front and track down looted art.',
  'Officers for the arts', 'The allies set up a corps of officers to protect monuments and to find the art that was taken.',
  W + 'Monuments,_Fine_Arts,_and_Archives_program')
h('war-ends', 'The war ends',
  'The war ends in Europe in May 1945 and in Asia in September. Many museums are damaged; their collections come home from their hiding places.',
  'Peace', 'The war ends. Many museums are damaged; their collections come home from their hiding places.',
  W + 'End_of_World_War_II_in_Europe')
h('works-recovered', 'Works recovered',
  'In 1945 the Monuments Men find works hidden in the salt mine at Altaussee and elsewhere, and collecting points such as Munich\'s sort them to return them. Of {museum}\'s works seized in the war, {n} come home; {lost} are still missing.',
  'Works recovered', 'Officers find looted works hidden in mines and castles and return what they can. Of {museum}\'s works seized in the war, {n} come home; {lost} are still missing.',
  W + 'Altaussee_salt_mine')

# ------------------------------------------------------------------------- the public museum
h('icom-founded', 'ICOM is founded',
  'In November 1946 the International Council of Museums is founded in Paris: museums of every country, with shared standards and ethics.',
  'A council of museums', 'The world\'s museums found a council of their own, with shared standards and ethics.',
  W + 'International_Council_of_Museums')
h('arts-council', 'The Arts Council',
  'In 1946 the Arts Council of Great Britain is founded to fund the arts from public money: the state becomes a patron.',
  'The state as patron', 'A government founds a council to give public money to the arts.',
  W + 'Arts_Council_of_Great_Britain')
h('indian-independence', 'Independence',
  'On 15 August 1947 India and Pakistan become independent; decolonisation begins across Asia and Africa.',
  'Independence', 'A great country in the east becomes independent of its empire; others will follow.',
  W + 'Indian_independence_movement')
h('hague-convention', 'The Hague Convention',
  'On 14 May 1954 the Hague Convention for the Protection of Cultural Property in the Event of Armed Conflict is signed: cultural property is to be spared and safeguarded in war.',
  'A convention for art in war', 'The nations agree that in war, cultural property is to be spared and safeguarded.',
  W + '1954_Hague_Convention_for_the_Protection_of_Cultural_Property_in_the_Event_of_Armed_Conflict')
h('guggenheim-opens', 'The Guggenheim\'s spiral',
  'In October 1959 the Solomon R. Guggenheim Museum opens in New York, in Frank Lloyd Wright\'s spiral building: the museum itself becomes a work to visit.',
  'A building to visit', 'A museum opens in a building so strange that people come to see the building as much as the art.',
  W + 'Solomon_R._Guggenheim_Museum')
h('year-of-africa', 'The Year of Africa',
  '1960: seventeen African countries become independent. Their governments and scholars begin to ask where their heritage is.',
  'A year of independence', 'In one year many countries become independent, and begin to ask where their heritage is.',
  W + 'Year_of_Africa')
h('mona-lisa-america', 'The Mona Lisa in America',
  'From January to March 1963 the Mona Lisa, lent by the Louvre, is shown at the National Gallery of Art in Washington and the Metropolitan Museum in New York; well over a million people queue to see it.',
  'A loan of a lifetime', 'A great museum lends its most famous picture across the ocean; more than a million people queue to see it.',
  W + 'Mona_Lisa')
h('florence-flood', 'The flood of Florence',
  'On 4 November 1966 the Arno floods Florence: churches, libraries and museums are under water, and conservators and volunteers come from all over the world. {museum} could send its own.',
  'A city of art flooded', 'A river floods a city of art; conservators and volunteers come from all over the world. {museum} could send its own.',
  W + '1966_flood_of_the_Arno')

# ------------------------------------------------------------------------- the blockbuster
h('unesco-1970', 'The UNESCO Convention',
  'On 14 November 1970 UNESCO adopts the Convention on the Means of Prohibiting and Preventing the Illicit Import, Export and Transfer of Ownership of Cultural Property. From now on, a work bought without a clean history may have left its country illegally: provenance matters.',
  'A convention against illicit trade', 'The nations agree to stop the illicit trade in cultural property. From now on, a work bought without a clean history is a risk.',
  W + '1970_UNESCO_Convention')
h('tutankhamun-tour', 'Treasures of Tutankhamun',
  'In 1972 "Treasures of Tutankhamun" opens at the British Museum, its most visited exhibition ever; the tour of the United States from 1976 to 1979 draws millions. The touring blockbuster is born. {museum} may host a show of its own, if it can keep the air steady and pay the insurance.',
  'A king\'s treasures on tour', 'A king\'s treasures go on tour; millions queue. {museum} may host a show of its own, if it can keep the air steady and pay the insurance.',
  W + 'Treasures_of_Tutankhamun')
h('world-heritage', 'The World Heritage Convention',
  'On 16 November 1972 UNESCO adopts the World Heritage Convention: places of outstanding value belong to all humanity.',
  'The heritage of humanity', 'The nations agree that some places belong to all of humanity.',
  W + 'World_Heritage_Convention')
h('oil-crisis', 'The oil crisis',
  'In October 1973 the Arab oil-producing states cut supplies; the price of oil quadruples, and public budgets tighten.',
  'Oil and money', 'The price of oil soars; governments have less money for museums.',
  W + '1973_oil_crisis')
h('un-resolution-3187', 'The United Nations on restitution',
  'On 18 December 1973 the UN General Assembly adopts Resolution 3187, "Restitution of works of art to countries victims of expropriation".',
  'A resolution on restitution', 'The assembly of nations calls for works taken from countries to be returned to them.',
  W + 'Repatriation_(cultural_heritage)')
h('pompidou', 'The Centre Pompidou',
  'In January 1977 the Centre Pompidou opens in Paris, its pipes and escalators on the outside: a museum of modern art as a busy public place.',
  'A museum like a machine', 'A museum of modern art opens with its pipes on the outside, as busy as a station.',
  W + 'Centre_Pompidou')
h('mbow-plea', 'A plea for return',
  'On 7 June 1978 Amadou-Mahtar M\'Bow, UNESCO\'s Director-General, appeals for "the return of an irreplaceable cultural heritage to those who created it"; UNESCO sets up a committee to promote such returns.',
  'A plea for return', 'The head of a world body appeals to museums to return works to the peoples who made them.',
  W + 'Amadou-Mahtar_M%27Bow')
h('mercouri', 'Melina Mercouri\'s request',
  'In 1982, at the UNESCO conference in Mexico City, Greece\'s minister of culture Melina Mercouri asks for the return of the Parthenon Marbles; Greece makes its formal request the next year. Museums holding Greek works taken by force are asked about them.',
  'A minister\'s request', 'A minister of culture asks, before the world, for the return of her country\'s sculptures from a foreign museum. Museums holding such works are asked about them.',
  W + 'Elgin_Marbles')
h('louvre-pyramid', 'The Louvre\'s pyramid',
  'In March 1989 I. M. Pei\'s glass pyramid opens as the Louvre\'s new entrance, built for the crowds of mass tourism.',
  'A glass entrance', 'A great museum opens a new entrance of glass, built for the crowds.',
  W + 'Louvre_Pyramid')
h('gardner-theft', 'The Gardner theft',
  'On 18 March 1990 thieves dressed as police officers steal thirteen works, Vermeer\'s The Concert among them, from the Isabella Stewart Gardner Museum in Boston. None has been recovered. Every museum looks at its own guards.',
  'A night\'s theft', 'Thieves dressed as police steal masterpieces from a museum in a night; they are never found. Every museum looks at its own guards.',
  W + 'Isabella_Stewart_Gardner_Museum_theft')
h('nagpra', 'NAGPRA',
  'On 16 November 1990 the Native American Graves Protection and Repatriation Act becomes law in the United States: museums must inventory Native American remains and sacred objects and return them to the tribes that ask. Museums elsewhere hear the same requests.',
  'A law for return', 'A country passes a law: its museums must return the ancestors and sacred objects of its first peoples when they are asked. Museums elsewhere hear the same requests.',
  W + 'Native_American_Graves_Protection_and_Repatriation_Act')
h('unidroit', 'The UNIDROIT Convention',
  'On 24 June 1995 the UNIDROIT Convention on Stolen or Illegally Exported Cultural Objects is adopted in Rome: buyers must show they took care to know where a work came from.',
  'Buyers must ask', 'A convention makes buyers of art responsible for asking where a work came from.',
  W + 'UNIDROIT_Convention_on_Stolen_or_Illegally_Exported_Cultural_Objects')
h('bilbao', 'The Guggenheim Bilbao',
  'In October 1997 the Guggenheim Museum Bilbao opens in Frank Gehry\'s titanium building, and the city\'s fortunes turn: the "Bilbao effect".',
  'A building that saves a city', 'A museum opens in a building so famous that it changes the fortunes of the city around it.',
  W + 'Guggenheim_Museum_Bilbao')
h('washington-principles', 'The Washington Principles',
  'On 3 December 1998, at the Washington Conference, forty-four governments endorse principles on art confiscated by the Nazis: provenance research, publicity, and "just and fair solutions" with the heirs.',
  'Principles for looted art', 'Many governments agree that art looted in the war must be researched, made known, and settled fairly with the heirs.',
  W + 'Washington_Conference_Principles_on_Nazi-Confiscated_Art')

# ------------------------------------------------------------------------- repatriation and open access
h('tate-modern', 'Tate Modern',
  'In May 2000 Tate Modern opens in the former Bankside Power Station in London, free to enter, and becomes one of the most visited museums of modern art in the world.',
  'A power station of art', 'An old power station becomes a museum of modern art, free to enter; millions come.',
  W + 'Tate_Modern')
h('universal-museums', 'The "universal museums"',
  'In December 2002 the directors of eighteen museums in Europe and the United States sign the Declaration on the Importance and Value of Universal Museums, arguing that their collections serve the people of every nation. Critics answer that it is an argument against restitution.',
  'Museums of the world', 'The directors of great museums declare that their collections belong to the whole world; critics answer that it is an argument for keeping what was taken.',
  W + 'Declaration_on_the_Importance_and_Value_of_Universal_Museums')
h('iraq-museum', 'The Iraq Museum looted',
  'In April 2003, as Baghdad falls, the National Museum of Iraq is looted; thousands of antiquities are stolen, and some appear on the market.',
  'A museum looted', 'In a war a national museum is looted; thousands of antiquities are stolen and some appear on the market.',
  W + 'Looting_of_the_Iraq_Museum')
h('getty-returns', 'The Getty returns antiquities',
  'In 2007 the J. Paul Getty Museum agrees to return forty antiquities to Italy that the Italian authorities showed had been illegally excavated or exported. Museums with works bought without papers are asked about them.',
  'A museum gives back', 'A rich museum agrees to return antiquities a country shows were dug up and exported illegally. Museums with works bought without papers are asked about them.',
  W + 'Getty_Villa')
h('financial-crisis', 'The financial crisis',
  'In September 2008 Lehman Brothers collapses and a global financial crisis follows; public budgets and private giving shrink.',
  'A crisis of the banks', 'The banks fail; public budgets and private giving shrink.',
  W + '2008_financial_crisis')
h('acropolis-museum', 'The Acropolis Museum',
  'In June 2009 the new Acropolis Museum opens in Athens, with a gallery for the Parthenon frieze in which casts stand in for the sculptures held in London.',
  'A gallery waiting', 'A new museum opens beneath an ancient temple, with places kept for the sculptures held abroad.',
  W + 'Acropolis_Museum')
h('rijksstudio', 'Rijksstudio',
  'In 2012 the Rijksmuseum in Amsterdam releases high-resolution images of its collection free for anyone to use, through Rijksstudio. Museums that have digitised their works are asked to do the same.',
  'Images for everyone', 'A great museum releases images of its works free for anyone to use. Museums that have digitised their works are asked to do the same.',
  W + 'Rijksmuseum')
h('palmyra', 'Palmyra',
  'In August 2015 the Islamic State destroys the Temple of Bel at Palmyra in Syria; looted antiquities from the region reach the market.',
  'A temple destroyed', 'An ancient temple is blown up in a war; looted antiquities from the region reach the market.',
  W + 'Temple_of_Bel')
h('tate-bp', 'Tate and BP part',
  'In March 2016 BP announces that its sponsorship of Tate, which began in 1990, will end in 2017, after years of protests against it. Museums with a sponsor are asked about theirs.',
  'A sponsor dropped', 'A great museum ends an oil company\'s sponsorship after years of protests. Museums with a sponsor are asked about theirs.',
  W + 'Tate')
h('met-open-access', 'The Met\'s Open Access',
  'On 7 February 2017 the Metropolitan Museum of Art releases more than 375,000 images of public-domain works under Creative Commons Zero, free for any use. Museums that have digitised their works are asked to do the same.',
  'Open access', 'A great museum releases hundreds of thousands of images, free for any use. Museums that have digitised their works are asked to do the same.',
  W + 'Metropolitan_Museum_of_Art')
h('ouagadougou', 'The Ouagadougou speech',
  'On 28 November 2017, at the University of Ouagadougou, President Emmanuel Macron says that Africa\'s heritage cannot remain a prisoner of European museums, and that within five years the conditions should be met for its temporary or permanent return.',
  'A president\'s promise', 'A president promises, before students in Africa, that his country\'s museums will return the works taken from the continent.',
  W + 'Repatriation_(cultural_heritage)')
h('sarr-savoy', 'The Sarr–Savoy report',
  'In November 2018 Felwine Sarr and Bénédicte Savoy deliver their report on the restitution of African cultural heritage to the French president: works taken without consent in the colonial era should be returned, if asked for.',
  'A report on restitution', 'Two scholars report to a president: works taken without consent under colonial rule should go home, if asked for.',
  W + 'Sarr%E2%80%93Savoy_Report')
h('covid', 'The museums close',
  'In March 2020 museums around the world close their doors against the COVID-19 pandemic.',
  'A pandemic', 'A pandemic closes the museums of the world.',
  W + 'Impact_of_the_COVID-19_pandemic_on_the_arts_and_cultural_heritage')
h('reopening', 'The museums reopen',
  'In 2021 museums reopen, many with timed tickets and fewer visitors at a time; the crowds come back slowly.',
  'The doors open again', 'The museums reopen, with timed tickets; the crowds come back slowly.',
  W + 'Impact_of_the_COVID-19_pandemic_on_the_arts_and_cultural_heritage')
h('abomey', 'The treasures of Abomey',
  'In November 2021 France returns twenty-six works taken from the palaces of Abomey in 1892 to Benin.',
  'Treasures go home', 'A country returns treasures its army took from a royal palace a century before.',
  W + 'Repatriation_(cultural_heritage)')
h('benin-returns', 'The Benin Bronzes go home',
  'In July 2022 Germany and Nigeria sign a joint declaration on the return of the Benin Bronzes in German museums; that autumn the Smithsonian and the Horniman Museum in London transfer ownership of theirs. Museums holding African works are asked about them.',
  'Bronzes go home', 'Museums in several countries return the bronzes taken from a royal city long ago. Museums holding African works are asked about them.',
  W + 'Benin_Bronzes')
h('icom-definition', 'A new definition of the museum',
  'In August 2022, in Prague, ICOM adopts a new definition of the museum: accessible and inclusive, fostering diversity and sustainability, with the participation of communities.',
  'What a museum is', 'The world\'s museums agree on a new definition: open to all, with the communities they serve.',
  W + 'International_Council_of_Museums')
h('sunflowers-soup', 'Soup on the Sunflowers',
  'On 14 October 2022 climate activists throw tomato soup at Van Gogh\'s Sunflowers in the National Gallery in London; the glass protects it. Museums put more of their works behind glass and more guards in their rooms.',
  'Soup on a masterpiece', 'Protesters throw soup at a famous painting; its glass protects it. Museums put more works behind glass.',
  W + 'Just_Stop_Oil')
h('british-museum-thefts', 'Thefts from the British Museum',
  'In August 2023 the British Museum reveals that items from its collection have been stolen, many never catalogued, and its director resigns. Every museum looks at its own storerooms.',
  'Thefts from within', 'A great museum reveals that objects have been stolen from its storerooms, many never catalogued. Every museum looks at its own.',
  W + 'British_Museum')
h('library-cyberattack', 'The British Library attacked',
  'In October 2023 a ransomware attack takes the British Library\'s systems offline for months. Museums with digital collections pay to protect them.',
  'An attack on a library', 'Criminals take a great library\'s systems offline for months. Museums with digital collections pay to protect them.',
  W + 'British_Library')
h('nagpra-2024', 'NAGPRA\'s new rules',
  'In January 2024 new regulations under NAGPRA take effect in the United States: museums need the consent of tribes to show their cultural items, and several close galleries. Museums elsewhere are asked about theirs.',
  'New rules for return', 'New rules require consent before museums show the sacred objects of first peoples; galleries close. Museums elsewhere are asked about theirs.',
  W + 'Native_American_Graves_Protection_and_Repatriation_Act')
