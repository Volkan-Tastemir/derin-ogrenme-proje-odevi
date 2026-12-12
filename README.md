# Türkçe Haber Metinlerinin BERTurk ile Sınıflandırılması

Derin Öğrenme dersi dönem projesi. Bir Türkçe haber metnini **7 kategoriden birine** (siyaset, dünya, ekonomi, kültür, sağlık, spor, teknoloji) otomatik olarak atayan, önceden eğitilmiş Türkçe BERT modeline (BERTurk) ince ayar yapılmış bir metin sınıflandırıcı. Klasik bir yöntemle (TF-IDF + Naive Bayes) karşılaştırılmıştır. Proje tamamen yerel bilgisayarda çalışır, bulut ortamı gerektirmez.

**Ekip:** [Volkan Taştemir – 24120205046 – Veri hazırlama, model eğitimi, sunum, demo]

## Problem ve motivasyon
Haber portalları ve arşivlerde haberleri elle etiketlemek yavaş ve maliyetlidir. Türkçe eklemeli (sondan eklemeli) bir dildir: "ev, evler, evlerimizden" gibi biçimler klasik kelime sayımı yöntemlerinde ayrı öznitelikler olur. Alt-kelime (WordPiece) tabanlı bir Transformer bu sorunu daha doğal biçimde ele alabilir.

## Veri seti
- **TTC-4900** (Hugging Face: [`savasy/ttc4900`](https://huggingface.co/datasets/savasy/ttc4900)), 4900 Türkçe haber, 7 sınıf.
- Ortalama uzunluk: **268,7 kelime**.
- Bölme: eğitim / doğrulama / test = 3920 / 490 / 490 (%80 / %10 / %10, sınıflara göre katmanlı, `random_state=42`).
- Ön işleme: boşluk temizliği. Baseline için Türkçe'ye uygun küçük harfe çevirme (`I→ı`, `İ→i`). BERT için WordPiece tokenizer, en fazla **256 token** (daha uzun haberlerin sonu kırpılır).

## Yöntem
| | |
|---|---|
| Model | `dbmdz/bert-base-turkish-cased` + sınıflandırma katmanı (768 → 7) |
| Kayıp fonksiyonu | Çapraz entropi |
| Optimizasyon | AdamW, weight decay 0.01 |
| Öğrenme oranı | 2e-5, 98 adım warmup (toplam adımın %10'u), sonra doğrusal azalma |
| Batch / Epoch / Maks. uzunluk | 16 / 4 / 256 |
| En iyi model seçimi | Doğrulama macro-F1 |
| Seed | 42 |
| Donanım | Yerel bilgisayar (Apple Silicon, MPS). NVIDIA GPU'da CUDA, GPU yoksa CPU otomatik seçilir |

> GPU (CUDA/MPS) yoksa notebook eğitimi kısaltmak için otomatik olarak 2 epoch ve 128 token kullanır; bu durumda sonuçlar aşağıdaki tablodan biraz farklı çıkabilir.

**Baseline:** TF-IDF (1-2 gram, `min_df=2`, sublinear tf) + Multinomial Naive Bayes (`alpha=0.1`).

## Sonuçlar (test kümesi, 490 haber)
| Model | Accuracy | Macro F1 |
|---|---|---|
| TF-IDF + Naive Bayes | 0.873 | 0.874 |
| **BERTurk (ince ayar)** | **0.933** | **0.932** |

BERTurk sınıf bazında (her sınıftan 70 test örneği):

| Sınıf | Precision | Recall | F1 |
|---|---|---|---|
| dünya | 0.890 | 0.929 | 0.909 |
| ekonomi | 0.932 | 0.786 | 0.853 |
| kültür | 0.958 | 0.971 | 0.965 |
| sağlık | 0.972 | 0.986 | 0.979 |
| siyaset | 0.913 | 0.900 | 0.906 |
| spor | 0.986 | 1.000 | 0.993 |
| teknoloji | 0.882 | 0.957 | 0.918 |

Grafikler: [`ciktilar/loss_curve.png`](ciktilar/loss_curve.png), [`ciktilar/confusion_matrix.png`](ciktilar/confusion_matrix.png), [`ciktilar/comparison.png`](ciktilar/comparison.png). Ham değerler: [`ciktilar/results.json`](ciktilar/results.json).

### Hata analizi ve sınırlılıklar
- 490 test örneğinde 33 hata var. Notebook'un yazdırdığı ilk 5 hatalı örneğe bakıldığında hataların önemli bir kısmı konu örtüşmesinden kaynaklanıyor: eski maliye bakanının ameliyatını anlatan siyaset haberi "sağlık", Karadeniz Ekonomik İşbirliği Örgütü toplantısını anlatan ekonomi haberi "dünya", Kızılay ve kalkınma ajanslarının incelenmesini anlatan ekonomi haberi "siyaset", bir girişimcinin hijyen çalışmasını anlatan ekonomi haberi "teknoloji" olarak tahmin edilmiş. Bu 5 örnek yalnızca ilk hatalardır, tüm hataları temsil etmez.
- En zayıf sınıf **ekonomi** (recall 0.786): 70 ekonomi haberinin 15'i yanlış sınıflandırılmış, bu da 33 hatanın 15'ine denk geliyor. En sık karışmalar ekonomi→teknoloji (5), ekonomi→siyaset (4), siyaset→dünya (4) ve ekonomi→dünya (3). Teknoloji sınıfının precision'ı en düşük (0.882): teknoloji olarak tahmin edilen 76 haberin 9'u başka sınıflara ait, bunların 5'i ekonomi haberi. Spor sınıfında hiç kaçırılan haber yok (recall 1.000). Olası neden konu örtüşmesidir (uluslararası ekonomi, teknoloji şirketi haberleri, ekonomi-siyaset kesişimi).
- Eğitim loss'u 2.0'dan yaklaşık 0.05-0.1 aralığına kadar düşerken doğrulama loss'u 2. epoch'ta yaklaşık 0.20 ile en düşük değerine ulaştı, 3. ve 4. epoch'ta yaklaşık 0.26'ya çıkıp orada sabit kaldı. Model büyük ölçüde ilk 2 epoch'ta öğrendi; sonrasında eğitim ve doğrulama loss'u arasındaki fark açılıyor, yani hafif aşırı uyum var. En iyi model doğrulama macro-F1'e göre seçildiği için kaydedilen model, doğrulama loss'unun en düşük olduğu epoch ile aynı olmayabilir.
- Tek eğitim koşusu (tek seed) ve 490 örneklik test kümesi kullanıldı. BERTurk ile baseline arasındaki yaklaşık 6 puanlık farkın kesinliği için birden fazla koşu gerekir.
- 256 token sınırı nedeniyle uzun haberlerin sonu modele verilmiyor.

## Demo
Notebook'un son hücresi yerel bir **Gradio** arayüzü başlatır (`http://127.0.0.1:7860`, internete açılmaz): haber metnini yapıştırın, en olası 3 kategori ve güven skoru görünür.

![Gradio demosu](ciktilar/demo_gradio.png)

## Nasıl çalıştırılır
Gereksinimler: Python 3.10–3.12, VS Code (Python ve Jupyter eklentileri) ya da Jupyter Notebook.

**1. Depoyu indirin ve proje klasörüne girin**
```bash
git clone <depo-adresi>
cd <depo-klasoru>
```

**2. Sanal ortam (venv) oluşturun.** Paketler sistem Python'una değil, sadece bu ortama kurulur.

macOS / Linux:
```bash
python3 -m venv .venv
source .venv/bin/activate
```
Windows (PowerShell):
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```
VS Code kullanıyorsanız `Ctrl/Cmd+Shift+P` → *Python: Create Environment* → *Venv* de aynı işi yapar. Notebook'u açınca sağ üstteki kernel seçiciden `.venv` ortamını seçin.

**3. Paketleri kurun (iki yoldan biri yeterlidir)**

- **Yol A: Notebook'un kurulum hücresi.** Notebook'un içindeki kurulum hücresi gerekli tüm paketleri indirip aktif ortama (`.venv`) kurar. İndirme ilerlemesini gösterir, bağlantı kesilirse kaldığı yerden devam eder ve indirilen dosyaları doğrular. Bu yolda terminalde ayrıca bir şey çalıştırmanız gerekmez; adım 4'te hücreleri sırayla çalıştırmak yeterlidir.
- **Yol B: `requirements.txt`.** Aynı paketlerin listesi depoda ayrıca verilmiştir; notebook dışında (terminal, sunucu vb.) çalışmak isteyenler için:
  ```bash
  pip install -r requirements.txt
  ```

NVIDIA GPU kullanacaksanız önce [pytorch.org](https://pytorch.org) adresindeki komutla CUDA'lı PyTorch'u kurun. Apple Silicon'da düz `torch` yeterlidir (`mps` otomatik kullanılır).

**4. Notebook'u çalıştırın:** `haber_siniflandirma_yerel.ipynb` dosyasını açın.
- **Baştan eğitmek için:** hücreleri sırayla çalıştırın (*Run All*). Veri seti ve BERTurk modeli ilk çalıştırmada Hugging Face'ten indirilir (internet gerekir), sonra önbellekten kullanılır. Eğitim sonunda model `ciktilar/berturk_model/` klasörüne, grafikler ve metrikler `ciktilar/` klasörüne kaydedilir.
- **Eğitilmiş model varsa eğitimsiz demo için:** *Run All* yapmayın. Sadece en alttaki "Canlı demo (Gradio)" hücresini çalıştırın; model `ciktilar/berturk_model/` klasöründen yüklenir ve internet gerekmez.

### Eğitilmiş modeli başka bir bilgisayara taşıma
Model dosyası (`model.safetensors`, yaklaşık 440 MB) GitHub'ın dosya sınırını aştığı için depoda **yer almaz** (`.gitignore` ile dışarıda bırakılmıştır). Modeli USB bellek ya da bulut üzerinden `ciktilar/berturk_model/` klasörü olarak kopyalayın. `.venv` klasörü taşınmaz; her bilgisayarda yeniden oluşturulmalıdır (adım 2 ve 3).

## Depo yapısı
```
haber_siniflandirma_yerel.ipynb   # veri, baseline, BERTurk eğitimi, değerlendirme, demo
requirements.txt                  # bağımlılık listesi (notebook'taki kurulum hücresine alternatif)
ciktilar/
  loss_curve.png, confusion_matrix.png, comparison.png, results.json, demo_gradio.png
  berturk_model/                  # eğitilmiş model (depoda yok, yerelde oluşur)
sunum/                            # dönem projesi sunumu (10 slayt)
Teknik_Rapor.pdf
```

## Kaynaklar
- Veri seti: TTC-4900, Savaş Yıldırım. https://huggingface.co/datasets/savasy/ttc4900 (adlandırması TTC-3600 veri setinden esinlenmiştir: Kılınç ve ark., *Journal of Information Science*).
- Model: BERTurk, `dbmdz/bert-base-turkish-cased`. https://huggingface.co/dbmdz/bert-base-turkish-cased
- Devlin ve ark., *BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding*, 2019.
