// Five-letter Turkish words, written lower case and shown upper case with Turkish rules (i → İ, ı → I).
// ANSWERS are common words the game picks from; EXTRA and MORE are further words accepted as guesses.

export const ANSWERS = `adres ahşap akşam aktör alarm albüm alkış altın ambar anlam anten araba arıza armut artık aslan atlas avize ayran ajans akrep alçak ahenk anket anons antik arena asker astar ayraç badem bahar bahçe bakır balık balon banka banyo barış basit başak bayat bayır bebek beden beyaz beyin bilet bilgi biber bitki boğaz boyun bölge böcek börek buhar bulut burun büyük bıçak bıyık bilek bozuk bugün bütün balta barut basın bavul belge bekçi beton beşik bilye bölüm buzul buket buruk cadde cahil canlı cesur ceket cevap ceviz cimri cisim cümle cihaz ciddi çadır çakal çakıl çamur çanta çarşı çatal çayır çekiç çelik çerez çiçek çizgi çocuk çorap çorba çukur çınar çilek çimen çizme çuval çabuk çeyiz çevre dalga damla davet davul defne deniz derin devam dikiş dilek direk doğal doğru dolap dönem döviz dünya dürüm düğme düşük düzen düğün damat demir dergi değer dolar doruk dönüş durak duvar duygu duman dümen ekmek elmas erken eşarp evren eylem eksik ekran engel erkek esnaf evcil evlat eşlik ezber fakir fener fidan fikir fiyat fırça fırın fıkra filiz firma forma fosil garip gelin genel geniş gölge görev güneş güzel güven giriş gitar giysi gizem gönül gübre güçlü gülüş gümüş güreş gazoz garaj gamze geçit gelir göğüs gölet haber hafta hakem halat halka hamak hamur hasta hayal hayat hazır hedef hesap hırka hızlı horoz huzur hücre hafif hamsi hasat havuç havuz hoşaf hurma ırmak ıslak ıssız ideal iklim ikram ilham imkan inanç incir insan irade istek işlem iplik ipucu iftar jeton kabak kader kadın kafes kahve kalem kalıp kamış kanat kanal kapak karar kaşık kavak kavun kayak kayık kazak kebap kemer kenar kepçe kibar kilim kiraz kitap köpek köprü kömür kumaş kumru kural kuşak kutup kuzey küçük kürek kırık kızak kızıl kabuk kadeh kağıt kalın kargo karga karın kasap kasım katır kavga kayıp kazan keman kılıç kilit kimya kiler klima kolay konak konuk korku koyun kulak kupon kuzen kütük lamba leğen limon liman lider liste lokum lokma madde maden makas masal maske melek merak mesaj metin meyve mimar model motor mutlu müzik mısır macun manav marul masum mayıs mekan müdür mühür nadir nakış narin nazik nefes nehir nesne nimet nişan nokta nüfus nohut nöbet olgun orman ortak omlet opera ödeme önlük örnek özlem özgür pamuk panik parça parti pasta pazar pembe perde pilot plaka posta pudra pınar pabuç palto paket pilav polis poşet radyo rakam resim robot roman rampa rende roket rozet sabah sabun sabır sahil sahne salon saray satır sayfa sebze sehpa sekiz sepet sevgi sınav sınır sıcak simit sinek sirke sokak sonuç soğan sorun soyut sucuk süslü sütun sıfır saksı salça sakal sakin sanat sayaç seçim sergi silgi simge sofra söğüt sürat şafak şahin şapka şarap şarkı şehir şeker şerit şubat şifre tabak tablo takım tamir tarak tarla tarih tatil tavan tavuk tekne telaş temiz tepsi terzi tilki tohum tören turşu tuzak türkü tütün tavla taksi tamam tanık taşıt tatlı tekme tepki testi teyze torba torun tulum turna turta tutku tünel uzman uygun uyarı ücret ünlem üzgün üçgen vagon valiz vapur vatan vergi verim video vişne vakit viraj vücut yakın yalan yarış yasak yatak yayla yazar yemek yeşil yokuş yolcu yorum yosun yüzük yakut yamaç yamuk yanak yanıt yaşam yavru yayın yelek yetki yiğit yudum yumak yüzey yüzme zaman zarar zarif zihin zemin zafer zehir zirve zorlu zurna`.split(' ')

const EXTRA = `abide açlık ahlak akıcı aktif alıcı alkol ancak arazi arıcı aşağı aşama aşırı aylık azgın astım aksan bakla bando batık benek bidon bitik bodur butik dağcı dalış deste devir dişçi esans etken etkin emsal ebedi falcı fanus final fular galip gidon günah hapis hatır hayır hüner ilkel ilmek imece kaçak kalça kepek kesik kurum mango mermi mezun önder organ otlak patik pasaj puset sağır sapan sarma sargı sedir sefer sevap sitem solak soyad süper talep talih tasma tavır tayfa telve tenha tesis tutum tümce tüylü ukala unvan üslup ünite vezir yarar yatay yemiş yünlü zalim zamir zümre almak atmak açmak aşmak içmek inmek itmek ölmek olmak etmek uçmak demek ermek ezmek oymak bağış bağlı bakış başka bazen belki bence biçim bilim birim bizim boyut bulgu buzlu camlı cephe coşku çalgı çalım çarık çekim çeşit çeşme çevik çıkış çıkar çırak çoban çoğul çökme çözüm çürük çizim daire damar darbe daima dayak değil delik deyim dikey dilim doğum dokuz dolma donuk dövme dudak durum duruş düdük düşüş düzey edebi eklem emzik engin enlem erime esmer evrim fasıl fayda fazla felek fiili fidye figür fiske fizik folyo forum gamlı gayet geçen geçiş gerek gidiş girdi giyim gizli gönye görgü görüş gözcü gözde gülle güruh hacim halen hamle hanım hasar hatta hazne hekim helva hemen henüz hepsi heves hisse hissi hukuk hurda husus hüküm hüzün hızla içeri içsel idare idman ihmal ikili iksir ilave ileri imdat ishal isyan işgal itici ivedi iyice jilet joker jokey kabin kablo kalan kanıt kanun karma karne karşı kaset kaşar katkı kavis kayma kazma kefil keler kemik kesin kesme keşif keyif kıdem kılık kımıl kısık kısım kısmi kıvam kirli koçan komik komşu kopya korna koşul köklü kubbe kulüp kurak kuruş kutlu küflü külah külçe künye kürsü lakap lades lafız lanet lazer lehçe levha levye lodos lokal lütuf lüfer makam malum mantı martı mazot medya mekik memur merci mesai metal metre mevki meyil mezar mikro minik miras mizah moral mumya nakit namlu namus nazar neden nesil nicel nikah nikel nitel niyet nüans obruk odacı okuma orası oylum ödünç öğlen ölçüm öneri önlem örgüt öteki ötücü övünç öznel palet panel parke pasif pelin pelte pençe petek peşin pilli plato poker polen prens proje pürüz rahat rahim rakip rapor refah rehin rejim rekor resmi revir ritim rodeo rötar rumuz rutin saban sadık sahan sahip sahte salep sanal sanık sanki sanrı satış savaş savcı sayın sazan sebep seçki sedye sekte selam selvi semiz senet serin serum sevda seyis sıfat sığır sıkça sınıf sırma sıska sinir siyah soğuk somun somut sonra sorgu soylu sözel stres suçlu sunak sunum surat susam sünek sürme süreç süsen şahıs şahsi şamar şanlı şayet şebek şekil şeref şimdi şirin şoför şölen şüphe şurup tabir tabur tahıl tahin tahta takas takla takoz talaş talim tanrı taraf tarif tartı taşlı tayın teker telif temas temel tempo tenis tenor terim terör tezat tezek tıbbi tıkaç tıpkı titiz tokat topuk topuz toplu tortu tozlu tufan tugay tuğla tuhaf turba tutar tutuk tuval tüfek tümen türbe türlü tüzük ucube uçkur uçucu uğrak umumi unsur uyruk ünsüz üstat üstün ütülü üzeri üzücü vahşi vakıf vakur vasat vekil velet virüs vites vokal vurgu vuruş yağış yağlı yahni yakıt yalak yanık yapay yarık yarın yarım yasal yatık yavan yavaş yaygı yazgı yazım yedek yekün yeğen yerel yetim yeter yığın yıkım yılan yitik yoğun yonga yörük yunus yüklü yürek yüzde yüzlü zahir zayıf zebra zerre zımba zulüm ılgın emici ekici seyir amele anane anlık ardıç artış aşevi aygıt ayrım bahis bakım balya basma baskı batak bekar berat beyit bilge binek birer biraz bolca bomba bütçe cebri cicim civar cıvık çakır çapak çaput çekme çeşni çıkma çırpı çizik çokça çörek çubuk dahil dalak dekor delil denge denek devre diken dimağ dizgi doğma doyum dökme dumur dürtü ekili eksen emare erzak evrak fakat fitil galon gazap germe gıcık gıdım göbek gurur hafız hakim halay halef haram hasım hasır haşin hatip havai havlu hayli hazin heybe hilal hindi hitap humus ırgat ışıma içlik idrak iffet ilahi infaz insaf irfan ispat israf işlek iştah itaat ithaf izole kabir kaide kakao kalay kalfa kamçı kanca kanlı kapan kaput katil katlı kayıt kaygı kayın kazık kekik keten kıble kırat kırma kimse kolon kombi komut konum kopuk köfte kurgu kurul kuşku küfür lonca lüzum mahir makul marka mecal mecra melez metot mısra milat mimik misal mizaç mobil modül motif muhit muzır mühim nakil nalın nasıl nasip nazım nefis nesir nezle nüsha ölçüt ölgün özgün pedal peluş peruk pinti pipet pişti radar ralli rasat reçel rimel rulet rumba sabit safha safra sahra sakar sakız salaş saman sancı seher sekme semer serap serçe sıtma sırça silik simya sivil sivri sosis sökük sönük sözde sürgü şimal tabla takat talan tango tanım taşra teğet teyel tekke tekin tente terfi tesir tetik tıraş tiner tiraj topaç tosun trafo tuğra tutam uğraş umacı vahim vahiy vakum verem vizon volta yalın yanal yankı yarma yaşlı yaver yazın yergi yıkık yonca yufka yular yumru zeval zifir zikir zinde`.split(' ')

/** Every word accepted as a guess. */
// More dictionary words accepted as guesses (2026-12-13): five-letter base forms taken from the TDD hunspell-tr word
// list (github.com/tdd-ai/hunspell-tr, MPL-2.0) and checked one by one; inflected forms and stem fragments left out.
const MORE = `abaza abdal abece abiye abone acaba acele acemi acuze acılı acıma adale adese adsız afaki afazi afsun afyon agora
agraf ahali ahbap ahkam ahlat ahmak ahraz ahret ahval aidat akaju akide akkor akmak akort akran aksak aksam aktar
alaca alaka albay aleni alevi aleyh alkil alkım allık altes altun amber ameli amigo amorf amper ampir ampul andaç
anemi angut anjin anlak anmak anter antet antre anyon aplik aport apsis aptal aracı araka arama ardıl arefe argon
arife aroma arpej arsız arter artçı arşiv arşın asabi asist asmak asude ataşe atlet attar atıcı avans avare avdet
avene avrat avurt aydın aygır aylak aymaz aynen ayrık ayrıt ayrıç ayvaz ayyaş ayyuk azami azize azmak azman azılı
ağyar aşina aşure bacak bagaj baget bakan balet bambu bamya banal banjo banko baraj barem baret barit bariz barok
baron basen basur basık basım batıl bayan bazik bağcı bağıl bağır bağıt başat bedel bedii beher behre belde beleş
belit belli bende bengi beniz besin beste beter betik betim beyan bezek bezir beşer beşli biblo bidat biniş birey
bitap bitim bitiş bitüm biyom bizon biçem biçki bloke bobin bohem bohça bombe borda bordo borsa branş bravo brike
bronz bronş bröve bucak budak budun buhur bukle bulak buluş bunak bunca burgu burma buton buçuk bölme bölük bölüt
böyle böğür bücür bükük büküm bünye bürgü büzgü büzük bıdık bıçkı cacık camcı camia canan casus cazcı cazip cebir
celal celep celse cemal cemre cenah cenap cenin cenup ceren ceset cezbe cezir cezve cibin cidar cihan cihat cihet
cilve cinas cinci cirit civan ciğer conta cumba cunta cübbe cülus cünüp cüret cüruf cürüm cüsse cüzam cılız dadaş
daimi dakik damak damga davar dağar dağlı defin degaj dekan dekar delgi delta demet demeç demin demli deney depar
derme derun derya desen devim deyiş dikiz dikme dikta dikte dinar dinci dirim disko divan divit diyar diyet diyez
diyot dizel dizem dizge dizin diğer dişil dişli dobra dogma dolgu domuz dosya doygu dozaj dozer doğan doğaç doğuş
draje drama duacı duble duhul dulda dural duvak duyum duyuş duçar dökük döküm dönek döner döngü dönük dönüm dönüt
dövüş döşek dübel düden dünür dürzü düğüm düşey düşeş dışkı ebleh ecdat edvar efekt efkar efsun egzoz ehram ehven
ejder ekose ekser eküri elbet elips elvan elyaf elzem emaye emlak emmek emtia emval enayi encam endam ender enfes
enkaz entel envai enzim eosen epope erbap erbaş erdem ergen ergin erkan erkeç erkin eroin ervah esham eskiz esnek
espri esrar esrik ester estet esvap etmen etnik etraf evaze evham evkaf evsaf evsiz evvel eylül eyvah eyvan eyyam
ezeli ezici eğmek eşhas eşraf eşref eşsiz facia fagot fahiş fahri fakih falan falez falso fanil faraş fasih fason
fatih fauna fazıl fedai felah fenol ferah ferdi ferme fesat fesih fetih fetiş fetva fetüs fevri feyiz fiber figan
filan filet finiş firak firar fitne fitre fişek flama flört flüor fodul fokus frank fresk freze fuaye fuhuş fulya
funda furya fücur fünye füsun fütur fıkıh fırka gabro gafil gaile gaita galat galoş garaz garbi garez garni gasıp
gavur gayda gayri gayya gazal gazel gazve gedik geliş genom gereç gergi gerze gerçi getto geven geviş geyik geyşa
geçim gider gocuk gonca goril gotik grizu guatr gudde guguk gulaş gulet gurme gurup gusto gusül gökçe gömüt gövde
güfte güleç günce güney güvey güveç güzaf güğüm gıdık gıpta habbe habip habis hacet haciz hadde hadis hadım haham
hakan hakir haklı halas halel halet halim halis haliç hamal hamam hamil hamiş hamut hangi hanut harap haraç harbi
harem haris hariç hasbi haset hasis haspa hassa hasut hasıl hatim hatme hatun hatıl havan havas havya havza haybe
hayda haydi hayıf hayız hazan hazım haçlı haşat heder helak helal helis helke hempa hemze herif hertz herze heyet
hicap hicaz hiciv hidiv hilaf hindu hiper hippi hisar hizip hokey hokka hoppa horon hotoz hudut hulus humma huruf
husuf husul hutbe huylu huzme hödük hörgü höyük hücum hüdai hülle hülya hünsa hıdiv hısım hıyar hızar hışım ibare
iblis ibret ibrik icbar idadi idari iddia idrar ifade iflah iflas ifrat ifraz ifrit ihale ihata ihbar ihdas ihlal
ihlas ihram ihraç ihsan ihsas ihtar ihvan ihzar ikame ikbal ikdam ikici ikmal ikona ikrah ikrar ikraz ilbay ilenç
ileti ilgeç ilgin ilhak ilkin illet ilmik ilzam imame imbat imbik imleç imren imsak indis inkar iptal irmik ironi
iskan iskor ismet ispir ispit istif istop ithal itham itina itlaf izafi izhar izlek izzet içkin içten içyağ iğdiş
iğfal işlev işmar işret işsiz işteş jarse kaban kabil kabul kabus kabza kadar kadem kadim kadir kadro kadük kafir
kafur kagir kahin kahpe kahya kahır kakma kakül kalas kalıt kamer kamet kamil kamus kanon kanto kanık kapri karat
karst karış kasis kasko kasna kasık kasır kasıt katar katip katma katot katre kavaf kaval kavas kavil kavim kavuk
kayaç kayış kaçış kağan kağnı kaşif keder kefal kefen kefir kehle kekeç kekre kelam kelek kelep kelle kemal kemha
kendi kenef kenet kepez kepir kerem kerih kerim keriz kerte kesat kesif kesim kesir kesit keski kesre keton ketum
keyfi kezza keşiş kibir kinin kiral kireç kiriş kirpi kirve kisve kitin kitle kitre klips klişe kobay kobra kodes
kodoş koket kokoz kolaj kolan kolej kolik kolit kolye konik konut kopuz kopça korno korse koton kotra kovuk koyak
kozak koşut kredi kriko kroşe kubur kucak kuduz kudüm kukla kulaç kulis kumar kumul kupür kuram kurna kurye kusur
kutsi kuvöz kuytu kuzin kuşet köhne köken körpe körük köste kötek köçek kübik külot kümes künde küret küspe kütle
küvet kılıf kımız kıraç kırba kısas kıssa kısır kısıt kıtır kıyak kıyas kıyma kıyım kışla kışın ladin lagün lahit
lahut lahza lakin lamel larva latif lavaj lavaş lavta layık lazım laçka lağım legal lehim lenfa lento lepra leziz
liber liken likit likör limbo limit lirik lisan litre lizöz logos lotus lügat lümen mabet madam maddi madem mafya
magma mahal mahur mahya maiye majör makak maket makro malul mambo mamul mamur mamut manda manej manga manik manto
mapus maral maraz maruf maruz masaj masif mason masör matah matbu matem mavna mazur maşuk mebus mecaz medet mehil
melik melun melül memba memnu menfi menşe meram mersi mesul mesut metan metil metod metro mevzi mezat meğer meşin
meşru meşum midye milim milis milli minör miraç mirza misak misil mitos mitoz miyav miyop mizan modal modem mokas
molla moloz monte moren moruk motel mubah mucit mukim munis murat muska muson muzip mösyö müftü müjde mülki mümin
mürit mürur müşir mıcır nabız nadas nafta nafıa nahif nahiv nahoş nakip nalça namaz nasır natür nazil nazir nazlı
nazır naçar naçiz nağme nebat nebze necip nedbe nedim nefer nefha nekes nemli nesep nezih neşir nifak nihai ninni
nipel nisan nisap nispi niyaz nizam niçin nodül norma noter nurlu nutuk nöron nüfuz nükte nüzul oberj ofset ojeci
oksit oktan oktav ondül ongun onsuz optik orfoz orlon ortam ortaç otizm otluk ovmak oynak oğlak oğlan padok pafta
pagan palas palaz pampa panda papaz paraf parka parya paten patoz payda payet pazen peder pelüş penis pense penye
peron perva peyda peyke pigme pikap piliç pirim piyaz piyes piyon pizza pişik polar polip polka pompa ponza porto
potas potin prese prima prizm prova pruva punto pusat püsür pütür pıhtı racon radde rafya ragbi rahip rahle raket
rakor rakım ramak ranza raspa raund rayba rayiç reaya recep redif refik refüj rekat remiz reses resif revan revaç
reyon rezil rical rijit rodaj rosto rotor rubai ruble rugan ruhlu röfle rögar rötuş rüküş rüsum rüsva rütbe rızık
sabot sahaf sahih sahur sakat sakil sakit salak salam salat salgı salim salip salto salvo salya samba samur sapma
sapık saraç sarih sarık saten sathi satir satıh sauna savak saygı sayha sayım sazlı saçak saçma sağcı sağrı seans
sebat sebil secde sedan sedef sefih sefil sefir sehim seksi selef selim senat sepya seren serge sesli seyit sezgi
sezon sicil sicim sidik sifon sihir sikke silah sille sinik sinsi sinüs siper siren siroz sisli siğil skala slayt
softa soket solar solcu soluk somak somon somya sonar sonat sonda sonek sonlu sorti spazm sperm sprey stant statü
steno streç suare subay suflö sukut sulak sulta sumak sunta supap suret susak susku susuz suvar sövgü sözcü sözlü
sübut süfli sükse sükun sükut sülük sülün sülüs sümük süngü sürek sürur sütlü sütçü süzme sıhhi sınai sırat sırık
sızma sıçan sığla taban tabii tabip tabut tabya tacil tacir taciz tadil tadım tafra tafta takip takke takva tamah
tamim tanin tapir tapon taret tarik tariz tarım tatar tavaf taviz tavus tayin tazim taziz tebaa teber tecil tecim
tefek tehir tekel tekil tekir tekst telef temin tenya teori teras terek tifüs tikel timüs tipik tirad tiran tirit
tiriz titan tokaç tomar tonaj tonga tonik tonoz topak topal topik torak torik torna total totem tramp trend triko
tröst tuluk tuman turfa turne tutya tuzla tuzlu tvist törpü tövbe tümel tümör tünek türev tüzel tıfıl tımar tırıs
ulama ulema ulufe umman urgan usare uskur ussal utanç uygar uyluk uymak uysal uşkun uşşak vacip vakar vakfe vakıa
valör varak varil varis varoş varta varye varış vasıf vasıl vatka vatoz vaşak vebal vecih veciz vefat vehim veled
velut venüs verev verni vezin vezne villa viran viski viyol volan votka vukuf vulva vuzuh vüsat vıcık yaban yafta
yahut yahşi yalpa yamak yaman yancı yangı yapma yapıt yaran yaren yargı yassı yatçı yavuz yaylı yayık yayım yazma
yazık yazıt yağcı yağız yaşıt yegan yemin yenge yengi yenik yerli yezit yeşim yirmi yobaz yorga yortu yosma yulaf
yumuk yuvar yönlü yüncü yürük zabit zabıt zahit zamba zango zanlı zaten zağar zebun zefir zekat zelil zelve zenci
zenne zerde zevat zevce zeyil zigot zille zilli ziyan zloti zorba zuhur zübde zühre zülüf züppe zıpır zırva zıvır
çakma çanak çancı çapul çatak çatkı çatma çavuş çaycı çağrı çehre çekik çekiş çekül çello çemen çeper çetin çifte
çinko çiroz çizer çolpa çomak çopur çorak çotuk çulha çökek çökel çökük çöküş çömez çöpçü çözgü çünkü çıban çıfıt
çıkık çıtır çıyan çığır ödlek öksüz öncül önsel öpmek ördek örmek örtük ötürü övmek özdek özdeş özerk özgül ülfet
ülger ülser ümmet ümran ürkek ürmek üryan üsküf üstel üzere üzmek ılıca ıslah ıslık ısrar şadır şahit şaibe şakak
şakir şakul şaman şamil şehit şehla şekel şekva şemal şerif şerik şerir şifon şilep şişko şoven şuara şömiz şöval
şöyle şükür şümul`.split(/\s+/)

export const ALLOWED = new Set([...ANSWERS, ...EXTRA, ...MORE])
