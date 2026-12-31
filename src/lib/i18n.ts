export type Locale = "ar" | "en";

// ── Shared data with translations ─────────────────────────────────────────

export const STATS_I18N = [
  { value: 15, suffix: "+", ar: "سنة خبرة", en: "Years Experience" },
  { value: 20000, suffix: "+", ar: "حالة ناجحة", en: "Successful Cases" },
  { value: 4, suffix: "", ar: "فروع", en: "Branches" },
  { value: 100, suffix: "%", ar: "رضا المرضى", en: "Patient Satisfaction" },
];

export const BRANCHES_I18N = [
  {
    id: 1,
    icon: "🏥",
    ar: {
      name: "التجمع الخامس",
      address: "كايرو ميديكال سنتر خلف المستشفى الجوى - شارع التسعين الشمالى",
    },
    en: {
      name: "New Cairo (Fifth Settlement)",
      address:
        "Cairo Medical Center, behind Air Force Hospital, North 90th St.",
    },
  },
  {
    id: 2,
    icon: "🏥",
    ar: {
      name: "المهندسين",
      address:
        "53 ش عبدالمُنعم رياض، Notion Medical Tower، الدور السادس، عيادة 606",
    },
    en: {
      name: "Mohandessin",
      address:
        "Clinic 606, 6th Floor, Notion Medical Tower, 53 Abdel Moneim Riad Street",
    },
  },
  {
    id: 3,
    icon: "🏥",
    ar: { name: "مدينة نصر", address: "40 شارع عباس العقاد أمام كوستا كافية" },
    en: {
      name: "Nasr City",
      address: "40 Abbas El-Akkad St., opposite Costa Café",
    },
  },
  {
    id: 4,
    icon: "🏥",
    ar: { name: "مدينتى", address: "ميديكال سنتر 1 مدينتى" },
    en: { name: "Madinaty", address: "Medical Center 1, Madinaty" },
  },
];

export const SERVICES_I18N = [
  {
    id: 1,
    icon: "🔬",
    ar: { title: "الحقن المجهري", category: "خصوبة" },
    en: { title: "IVF / ICSI", category: "Fertility" },
  },
  {
    id: 2,
    icon: "💊",
    ar: { title: "ولادة بدون ألم", category: "ولادة" },
    en: { title: "Painless Delivery", category: "Delivery" },
  },
  {
    id: 3,
    icon: "🤰",
    ar: { title: "متابعة الحمل", category: "حمل" },
    en: { title: "Pregnancy Follow-up", category: "Pregnancy" },
  },
  {
    id: 4,
    icon: "⚕️",
    ar: { title: "جراحات نسائية", category: "جراحة" },
    en: { title: "Gynecological Surgery", category: "Surgery" },
  },
  {
    id: 5,
    icon: "🩺",
    ar: { title: "علاج بطانة الرحم المهاجرة", category: "علاج" },
    en: { title: "Endometriosis Treatment", category: "Treatment" },
  },
  {
    id: 6,
    icon: "🩻",
    ar: { title: "الأورام الليفية بالرحم", category: "علاج" },
    en: { title: "Uterine Fibroids", category: "Treatment" },
  },
  {
    id: 7,
    icon: "🔬",
    ar: { title: "علاج التكييس المبيضي", category: "علاج" },
    en: { title: "PCOS Treatment", category: "Treatment" },
  },
  {
    id: 8,
    icon: "📅",
    ar: { title: "اضطرابات الدورة الشهرية", category: "علاج" },
    en: { title: "Menstrual Disorders", category: "Treatment" },
  },
  {
    id: 9,
    icon: "💉",
    ar: { title: "انقطاع سن الطمث", category: "علاج" },
    en: { title: "Menopause Management", category: "Treatment" },
  },
  {
    id: 10,
    icon: "⚗️",
    ar: { title: "الهرمونات التعويضية", category: "علاج" },
    en: { title: "Hormone Replacement Therapy", category: "Treatment" },
  },
  {
    id: 11,
    icon: "🎗️",
    ar: { title: "الكشف المبكر عن أورام الثدي", category: "وقاية" },
    en: { title: "Breast Cancer Screening", category: "Prevention" },
  },
  {
    id: 12,
    icon: "🔍",
    ar: { title: "الكشف المبكر عن الأورام النسائية", category: "وقاية" },
    en: { title: "Gynecological Cancer Screening", category: "Prevention" },
  },
  {
    id: 13,
    icon: "💊",
    ar: { title: "وسائل منع الحمل", category: "وقاية" },
    en: { title: "Contraception", category: "Prevention" },
  },
  {
    id: 14,
    icon: "👶",
    ar: { title: "فحص تشوهات الجنين", category: "حمل" },
    en: { title: "Fetal Anomaly Scan", category: "Pregnancy" },
  },
  {
    id: 15,
    icon: "🩺",
    ar: { title: "علاج عدوى الجهاز التناسلى", category: "علاج" },
    en: { title: "Reproductive Tract Infections", category: "Treatment" },
  },
  {
    id: 16,
    icon: "💊",
    ar: { title: "علاج آلام الحوض المزمنة", category: "علاج" },
    en: { title: "Chronic Pelvic Pain", category: "Treatment" },
  },
  {
    id: 17,
    icon: "📡",
    ar: { title: "سونار دقيق", category: "تشخيص" },
    en: { title: "Detailed Ultrasound", category: "Diagnosis" },
  },
  {
    id: 18,
    icon: "⚠️",
    ar: { title: "متابعة الحمل الخطر", category: "حمل" },
    en: { title: "High-Risk Pregnancy Care", category: "Pregnancy" },
  },
  {
    id: 19,
    icon: "🔬",
    ar: { title: "أطفال الأنابيب", category: "خصوبة" },
    en: { title: "IVF", category: "Fertility" },
  },
  {
    id: 20,
    icon: "🧬",
    ar: { title: "تلقيح صناعى", category: "خصوبة" },
    en: { title: "IUI (Artificial Insemination)", category: "Fertility" },
  },
  {
    id: 21,
    icon: "🔍",
    ar: { title: "تأخر الحمل - تشخيص وعلاج", category: "خصوبة" },
    en: { title: "Infertility Diagnosis & Treatment", category: "Fertility" },
  },
  {
    id: 22,
    icon: "🔭",
    ar: { title: "منظار البطن التشخيصى والعلاجى", category: "جراحة" },
    en: { title: "Diagnostic & Therapeutic Laparoscopy", category: "Surgery" },
  },
  {
    id: 23,
    icon: "🔭",
    ar: { title: "منظار الرحم التشخيصى والعلاجى", category: "جراحة" },
    en: { title: "Diagnostic & Therapeutic Hysteroscopy", category: "Surgery" },
  },
  {
    id: 24,
    icon: "💍",
    ar: { title: "فحوصات ما قبل الزواج", category: "وقاية" },
    en: { title: "Pre-Marital Tests", category: "Prevention" },
  },
  {
    id: 25,
    icon: "👶",
    ar: { title: "ولادة طبيعية وقيصرية", category: "ولادة" },
    en: { title: "Normal & C-Section Delivery", category: "Delivery" },
  },
  {
    id: 26,
    icon: "📡",
    ar: { title: "سونار مهبلى", category: "تشخيص" },
    en: { title: "Transvaginal Ultrasound", category: "Diagnosis" },
  },
  {
    id: 27,
    icon: "📡",
    ar: { title: "سونار رباعى الأبعاد", category: "تشخيص" },
    en: { title: "4D Ultrasound", category: "Diagnosis" },
  },
  {
    id: 28,
    icon: "💉",
    ar: { title: "الإبيدورال للولادة الطبيعية", category: "ولادة" },
    en: { title: "Epidural for Normal Delivery", category: "Delivery" },
  },
  {
    id: 29,
    icon: "💊",
    ar: { title: "تركيب اللولب الهرمونى", category: "وقاية" },
    en: { title: "Hormonal IUD Insertion", category: "Prevention" },
  },
  {
    id: 30,
    icon: "⚕️",
    ar: { title: "استئصال الرحم والمبيض بالمنظار", category: "جراحة" },
    en: { title: "Laparoscopic Hysterectomy", category: "Surgery" },
  },
  {
    id: 31,
    icon: "✨",
    ar: { title: "عمليات تجميل المهبل", category: "تجميل" },
    en: { title: "Vaginal Rejuvenation", category: "Cosmetic" },
  },
  {
    id: 32,
    icon: "✨",
    ar: { title: "فيلر شفرات المهبل", category: "تجميل" },
    en: { title: "Labia Filler", category: "Cosmetic" },
  },
  {
    id: 33,
    icon: "✨",
    ar: { title: "ليزر لتضييق المهبل", category: "تجميل" },
    en: { title: "Laser Vaginal Tightening", category: "Cosmetic" },
  },
  {
    id: 34,
    icon: "✨",
    ar: { title: "بوتوكس لعلاج التشنج المهبلى", category: "تجميل" },
    en: { title: "Botox for Vaginismus", category: "Cosmetic" },
  },
  {
    id: 35,
    icon: "🤱",
    ar: { title: "رعاية ما قبل وبعد الولادة", category: "ولادة" },
    en: { title: "Pre & Postnatal Care", category: "Delivery" },
  },
];

// ── Legal pages (privacy / terms), written from the app's actual behavior ──

export interface LegalSection {
  heading: string;
  body: string;
}

export interface LegalPage {
  title: string;
  description: string;
  intro: string;
  sections: LegalSection[];
}

export const PRIVACY_I18N: Record<Locale, LegalPage> = {
  ar: {
    title: "سياسة الخصوصية",
    description:
      "كيف يجمع موقع عيادة د. محمد الدمياطي بياناتك ويستخدمها ويحميها: بيانات الحساب والملفات الطبية والمدفوعات وملفات تعريف الارتباط.",
    intro:
      "توضح هذه السياسة البيانات التي يعالجها الموقع عند إنشاء حساب أو إرسال طلب دفع أو الوصول إلى ملفاتك الطبية، وكيف تُستخدم وتُحمى.",
    sections: [
      {
        heading: "ما البيانات التي نجمعها؟",
        body: "بيانات إنشاء الحساب (الاسم والبريد الإلكتروني ورقم الهاتف)، وبيانات طلبات الدفع وإيصالاتها، والملفات الطبية المرتبطة بحساب المريض، إضافة إلى بيانات تقنية ضرورية لتشغيل الموقع مثل ملفات تعريف ارتباط الجلسة وتفضيل اللغة وسجلات الوصول الأمنية.",
      },
      {
        heading: "كيف نستخدم بياناتك؟",
        body: "لإنشاء حسابك وتسجيل دخولك، وإتاحة ملفاتك الطبية لك وحدك، ومعالجة طلبات الدفع والرد عليها، وتأمين الحسابات ومنع إساءة الاستخدام، والتواصل معك بشأن طلباتك ومواعيدك.",
      },
      {
        heading: "من يطّلع على بياناتك؟",
        body: "أنت صاحب البيانات أولًا. وقد يطّلع عليها الفريق المخول بإدارة العيادة بالقدر اللازم لتشغيل الخدمة ومتابعة طلبك الطبي أو المالي. كما تُخزَّن البيانات لدى مزوّدي الاستضافة والتخزين والبريد الإلكتروني الذين يشغّلون الموقع، بالقدر اللازم فقط لهذا الغرض.",
      },
      {
        heading: "الاحتفاظ بالبيانات وحذفها",
        body: "نحتفظ ببيانات الحساب والملفات والطلبات ما دامت الحسابات والطلبات قائمة ولأغراض تشغيلية وقانونية مشروعة. وعند حذف الحساب أو انتهاء الحاجة إليها تُحذف البيانات أو يُزال ما يربطها بهوية صاحبها.",
      },
      {
        heading: "حقوقك",
        body: "يمكنك في أي وقت طلب الاطلاع على بيانات حسابك أو تصحيحها أو حذفها بالتواصل معنا عبر البريد الإلكتروني الرسمي للعيادة أو عبر واتساب.",
      },
      {
        heading: "ملفات تعريف الارتباط والتقنيات المشابهة",
        body: "نستخدم ملفات تعريف ارتباط ضرورية لتسجيل الدخول وتفضيل اللغة، وقد تُستخدم أدوات قياس مثل Meta Pixel لفهم زيارات الصفحات وتحسين الموقع. يمكنك التحكم في ملفات تعريف الارتباط من إعدادات متصفحك، وقد يؤثر تعطيلها الضرورية في تسجيل الدخول.",
      },
      {
        heading: "التواصل معنا",
        body: "لأي سؤال عن هذه السياسة أو بياناتك، راسلنا على البريد الإلكتروني للعيادة أو عبر الهاتف/واتساب المعلنين في الموقع.",
      },
    ],
  },
  en: {
    title: "Privacy Policy",
    description:
      "How Dr. Mohamed Eldomiaty's clinic website collects, uses and protects your data: account details, medical files, payments and cookies.",
    intro:
      "This policy explains what data the site processes when you create an account, submit a payment request or access your medical files, and how it is used and protected.",
    sections: [
      {
        heading: "What data do we collect?",
        body: "Account sign-up data (name, email address and phone number), payment-request data and receipts, the medical files linked to a patient account, and technical data needed to run the site such as session and language cookies and security access logs.",
      },
      {
        heading: "How do we use your data?",
        body: "To create your account and sign you in, to make your medical files available to you alone, to process and respond to payment requests, to secure accounts and prevent abuse, and to contact you about your requests and appointments.",
      },
      {
        heading: "Who can access your data?",
        body: "You, as the data owner, first. Authorized clinic administration staff may access it only as needed to run the service and follow up your medical or payment request. Hosting, storage and email providers that operate the site process it only as necessary for that purpose.",
      },
      {
        heading: "Retention and deletion",
        body: "Account, file and request data is retained while accounts and requests remain active and for legitimate operational and legal purposes. When an account is deleted or the data is no longer needed, it is deleted or de-identified.",
      },
      {
        heading: "Your rights",
        body: "You may request access to, correction of, or deletion of your account data at any time by contacting us via the clinic's official email or WhatsApp.",
      },
      {
        heading: "Cookies and similar technologies",
        body: "We use cookies required for sign-in and language preference, and measurement tools such as the Meta Pixel may be used to understand page visits and improve the site. You can control cookies in your browser settings; disabling essential ones may affect sign-in.",
      },
      {
        heading: "Contact us",
        body: "For any question about this policy or your data, email the clinic or reach us by phone/WhatsApp listed on the site.",
      },
    ],
  },
};

export const TERMS_I18N: Record<Locale, LegalPage> = {
  ar: {
    title: "الشروط والأحكام",
    description:
      "شروط استخدام موقع وحساب عيادة د. محمد الدمياطي: مسؤولية الحساب، والملفات الطبية، وروابط الدخول، وطلبات الدفع.",
    intro:
      "باستخدامك هذا الموقع أو إنشائك حسابًا فيه فأنت توافق على الشروط التالية التي تنظّم علاقتك بالعيادة عبر المنصة.",
    sections: [
      {
        heading: "الحساب ومسؤوليتك عنه",
        body: "أنت مسؤول عن صحة البيانات التي تسجّلها وعن سرية كلمة المرور، وعن كل نشاط يتم عبر حسابك. أبلغنا فورًا عند الاشتباه في أي دخول غير مصرح به.",
      },
      {
        heading: "الملفات الطبية والخدمات",
        body: "الملفات الطبية خاصة بصاحب الحساب ولا تُتاح إلا له بعد التحقق من تسجيل الدخول واكتمال متطلبات الدفع حيثما تنطبق. المحتوى والمقالات على الموقع لغرض معلوماتي عام ولا يغني عن الاستشارة الطبية المباشرة.",
      },
      {
        heading: "روابط الدخول واستعادة كلمة المرور",
        body: "روابط تأكيد البريد واستعادة كلمة المرور أحادية الاستخدام ومحدودة المدة، ولا يجوز مشاركتها مع أي شخص آخر.",
      },
      {
        heading: "طلبات الدفع",
        body: "تُرسَل طلبات الدفع عبر الموقع وتُراجَع يدويًا؛ وقد تُرفض أو يُطلب إثبات إضافي. لا تُفعَّل أي خدمة مدفوعة قبل قبول الطلب وتأكيده.",
      },
      {
        heading: "توفر الخدمات وتعديل الشروط",
        body: "قد تتغير مواصفات الخدمات أو تتوقف أجزاء من الموقع أو تُعدَّل هذه الشروط من وقت لآخر. استمرار استخدامك للموقع بعد أي تعديل يعني قبولك النسخة المحدّثة.",
      },
      {
        heading: "التواصل معنا",
        body: "لأي استفسار عن هذه الشروط أو عن طلباتك وحسابك، تواصل عبر البريد الإلكتروني الرسمي للعيادة أو الهاتف/واتساب المعلنين في الموقع.",
      },
    ],
  },
  en: {
    title: "Terms of Service",
    description:
      "Terms for using Dr. Mohamed Eldomiaty's clinic website and account: account responsibility, medical files, sign-in links and payment requests.",
    intro:
      "By using this site or creating an account on it, you agree to the following terms governing your relationship with the clinic through the platform.",
    sections: [
      {
        heading: "Accounts and your responsibility",
        body: "You are responsible for the accuracy of the data you register, for the secrecy of your password, and for all activity under your account. Notify us immediately if you suspect unauthorized access.",
      },
      {
        heading: "Medical files and services",
        body: "Medical files belong to the account holder and are made available only to them after sign-in verification and completion of any applicable payment requirements. Site content and articles are general information and do not replace direct medical consultation.",
      },
      {
        heading: "Sign-in and password-reset links",
        body: "Email-verification and password-reset links are single-use and time-limited. Do not share them with anyone else.",
      },
      {
        heading: "Payment requests",
        body: "Payment requests are submitted through the site and reviewed manually; they may be declined or additional proof may be requested. No paid service is activated before the request is accepted and confirmed.",
      },
      {
        heading: "Availability and changes",
        body: "Services may change, parts of the site may be unavailable, and these terms may be updated from time to time. Continued use after any change means you accept the updated version.",
      },
      {
        heading: "Contact us",
        body: "For questions about these terms, your requests or your account, contact the clinic's official email or the phone/WhatsApp listed on the site.",
      },
    ],
  },
};

export const TESTIMONIALS_I18N = [
  {
    id: 1,
    ar: {
      text: "ولادة ممتعة للغاية بدون أي ألم، بجد مش مصدقة لغاية دلوقتى",
      author: "هند كمال",
    },
    en: {
      text: "An amazing painless fertility — I still can't believe it!",
      author: "Hind Kamal",
    },
  },
  {
    id: 2,
    ar: {
      text: "أفضل دكتور حقن مجهرى على الإطلاق، الحمد لله عمليتى نجحت وحامل بتوأم",
      author: "أسماء يوسف",
    },
    en: {
      text: "The best IVF specialist I've ever met.. My procedure succeeded and I'm pregnant with twins, alhamdulillah.",
      author: "Asmaa Youssef",
    },
  },
  {
    id: 3,
    ar: {
      text: "دكتور متميز بالمعاملة الحسنة وخبرته فى العمل وسهولة التشخيص والعلاج",
      author: "سارة ماهر",
    },
    en: {
      text: "An outstanding doctor — kind, experienced, and provides accurate diagnosis and effective treatment.",
      author: "Sara Maher",
    },
  },
  {
    id: 4,
    ar: {
      text: "أنت أحسن دكتور فى العالم بجد، غيرت نظرتى لمصر وأطباء مصر",
      author: "علياء أحمد",
    },
    en: {
      text: "You are truly the best doctor in the world. You changed my view of Egyptian medicine.",
      author: "Alia Ahmed",
    },
  },
  {
    id: 5,
    ar: {
      text: "كنت بأعانى من الإجهاض المتكرر وبمتابعة حضرتك الدقيقة وصلت للشهر التاسع، والله مش مصدقة",
      author: "نهلة ربيع",
    },
    en: {
      text: "I suffered from recurrent miscarriages. With his careful follow-up I reached 9 months — I still can't believe it.",
      author: "Nahla Rabie",
    },
  },
  {
    id: 6,
    ar: {
      text: "ولادة طبيعية بدون ألم وبدون أي جرح وأنا بكرية، مش مصدقة إنه مفيش جرح مهبلى",
      author: "بسملة على",
    },
    en: {
      text: "A natural fertility with no pain and no tear as a first-time mother — I can't believe there was no episiotomy.",
      author: "Basmala Ali",
    },
  },
  {
    id: 7,
    ar: {
      text: "كنت مرعوبة وخايفة وحضرتك طمنتنى، مرسى جدا لك على تعاملك الراقى وذوقك",
      author: "سوزان ماهر",
    },
    en: {
      text: "I was terrified, but he reassured me completely. Thank you so much for your kindness and professionalism.",
      author: "Susan Maher",
    },
  },
  {
    id: 8,
    ar: {
      text: "شكرا شكرا شكرا، بجد حققت حلمى، ربنا يرزقك ويسعدك",
      author: "علا رجب",
    },
    en: {
      text: "Thank you, thank you, thank you — you truly made my dream come true. May God bless you.",
      author: "Ola Ragab",
    },
  },
  {
    id: 9,
    ar: {
      text: "أنصح وأرشح د. محمد الدمياطى لأي سيدة عاوزة حمل أو متابعة حمل أو ولادة",
      author: "سها ماهر",
    },
    en: {
      text: "I highly recommend Dr. Eldomiaty to any woman seeking fertility treatment, pregnancy follow-up, or delivery.",
      author: "Soha Maher",
    },
  },
  {
    id: 10,
    ar: {
      text: "بنستفيد من خبرته فى إنجلترا، سويت حقن مجهرى ونجح، بجد فى مصر عندنا مستويات عالية من العلم",
      author: "ملك المهدى",
    },
    en: {
      text: "His experience in the UK made a real difference. My IVF succeeded — Egypt truly has world-class medical standards.",
      author: "Malak Elmahdy",
    },
  },
];

export const DOCTOR_CREDENTIALS_I18N = [
  {
    ar: "استشارى أمراض النساء والتوليد والحقن المجهري والمناظير",
    en: "Consultant OB/GYN, IVF & Laparoscopy",
  },
  {
    ar: "طب القصر العينى - جامعة القاهرة",
    en: "Kasr Al-Ainy Faculty of Medicine, Cairo University",
  },
  {
    ar: "عضو الجمعية الملكية لجراحات النساء والتوليد بإنجلترا",
    en: "Member of the Royal College of Obstetricians and Gynaecologists (UK) - RCOG",
  },
  {
    ar: "عضو الجمعية الأمريكية لتأخر الإنجاب والحقن المجهري",
    en: "Member of the American Society for Reproductive Medicine - ASRM",
  },
];

// ── UI string translations ────────────────────────────────────────────────

export const UI = {
  ar: {
    // Navbar
    skip: "انتقل إلى المحتوى الرئيسي",
    nav: "التنقل الرئيسي",
    menuOpen: "فتح القائمة",
    menuClose: "إغلاق القائمة",
    langSwitch: "تغيير اللغة",
    cta: "احجز موعدك",
    ctaFull: "احجز موعدك الآن",
    ctaAria: "احجز موعدك عبر واتساب",
    callUs: "اتصل بنا",
    // Hero
    specialty: "استشارى أمراض النساء والتوليد",
    available: "متاح للحجز",
    branches4: "4 فروع بالقاهرة",
    doctorName: "د. محمد الدمياطي",
    doctorSub: "استشارى نساء وتوليد وحقن مجهرى",
    trust1: "خبرة 15+ سنة",
    trust2: "20000+ حالة ناجحة",
    trust3: "عضو الجمعية الملكية البريطانية",
    // About
    aboutBadge: "عن الدكتور",
    // Services
    servicesBadge: "خدماتنا",
    servicesTitle: "خدمات",
    servicesHighlight: "العيادة",
    catAll: "الكل",
    cats: ["خصوبة", "ولادة", "حمل", "جراحة", "علاج", "تشخيص", "وقاية", "تجميل"],
    // Stats — labels come from STATS_I18N
    // Video
    videoBadge: "من العيادة",
    videoTitle: "كلمة",
    videoHighlight: "الدكتور",
    videoDesc:
      "لكل سيدة بتحلم بطفل، أو عندها مشاكل فى الحمل، أو حامل، أو مقبلة على الولادة",
    playVideo: "تشغيل الفيديو",
    openFb: "فتح على فيسبوك",
    // Branches
    branchesBadge: "فروعنا",
    branchesTitle: "نحن",
    branchesHighlight: "قريبون منك",
    branchesDesc: "4 فروع في أبرز مناطق القاهرة لخدمتك",
    directions: "الاتجاهات",
    bookBranch: "احجز في هذا الفرع",
    contactNow: "تواصل معنا الآن",
    contactDesc: "نحن هنا للإجابة على جميع استفساراتك",
    whatsapp: "واتساب",
    // Testimonials
    testimonialsBadge: "تجارب حقيقية",
    testimonialsTitle: "آراء من ",
    testimonialsHighlight: "وثقوا بنا",
    testimonialsDesc: "آراء حقيقية من زوار وثقوا بنا في أهم لحظات حياتهم",
    patient: "حالة",
    prevReview: "التقييم السابق",
    nextReview: "التقييم التالى",
    page: "الصفحة",
    // Contact
    contactBadge: "تواصل معنا",
    contactTitle: "نحن هنا",
    contactHighlight: "من أجلك",
    contactSubDesc: "تواصل معنا عبر أي وسيلة تناسبك لحجز موعدك",
    whatsappLabel: "واتساب",
    phoneLabel: "هاتف",
    addressLabel: "العنوان",
    addressValue: "فروع متعددة — القاهرة",
    emailLabel: "بريد إلكتروني",
    followUs: "تابعنا على",
    bookNow: "احجز موعدك الآن",
    bookDesc: "تواصل معنا عبر واتساب أو اتصل بنا مباشرة",
    // Footer
    footerSub: "نساء · توليد · حقن مجهرى",
    footerDesc:
      "استشارى أمراض النساء والتوليد والحقن المجهري والمناظير بطب القصر العينى جامعة القاهرة. عضو الجمعية الملكية البريطانية والجمعية الأمريكية للإنجاب.",
    ourBranches: "فروعنا",
    quickLinks: "روابط سريعة",
    copyright: "جميع الحقوق محفوظة.",
    madeWith: "صُنع بـ",
    madeFor: "لصحة المرأة المصرية",
    // MobileCTA
    call: "اتصال",
    // Social
    facebook: "فيسبوك",
    youtube: "يوتيوب",
    instagram: "إنستجرام",
    // Login
    loginTitle: "تسجيل الدخول",
    loginMsg: "أدخل بياناتك للوصول إلى حسابك",
    loginButton: "سجل دخول",
    loginLoading: "جاري الدخول...",
    forgotPasswordLink: "نسيت كلمة المرور؟",
    forgotPasswordTitle: "استعادة كلمة المرور",
    forgotPasswordMsg:
      "أدخل بريدك الإلكتروني وسنرسل لك رابطًا لإعادة تعيين كلمة المرور.",
    forgotPasswordButton: "إرسال رابط الاستعادة",
    forgotPasswordSending: "جاري الإرسال...",
    forgotPasswordSent:
      "إذا كان البريد مسجلًا لدينا، فقد أرسلنا إليه رابطًا لإعادة تعيين كلمة المرور. الرابط صالح لمدة 30 دقيقة.",
    backToLogin: "العودة لتسجيل الدخول",
    // Site metadata (localized <head> in root layout + articles index)
    siteTitle: "د. محمد الدمياطي | نساء وتوليد وحقن مجهري بالقاهرة",
    siteDescription:
      "عيادة د. محمد الدمياطي لطب النساء والتوليد والحقن المجهري والمناظير بالقصر العيني. احجز موعدك في التجمع الخامس أو المهندسين أو مدينة نصر أو مدينتي.",
    articlesTitle: "المقالات الطبية | د. محمد الدمياطي",
    articlesDescription:
      "مقالات موثوقة في النساء والتوليد والحقن المجهري ومتابعة الحمل والولادة، بأسلوب مبسط من عيادة د. محمد الدمياطي بالقاهرة.",
    articlesPageTitle: "المقالات الطبية - صفحة {page} | د. محمد الدمياطي",
    // Articles
    articles: "المقالات",
    medicalArticles: "المقالات الطبية",
    noArticlesYet: "لا توجد مقالات منشورة بعد.",
    backToArticles: "العودة إلى المقالات",
    breadcrumb: "مسار التنقل",
    pagination: "تصفح الصفحات",
    home: "الرئيسية",
    articleAuthor: "بقلم د. محمد الدمياطي",
    articlePublishedOn: "نُشر في",
    articleUpdatedOn: "آخر تحديث في",
    // Admin articles tab
    articlesManagement: "إدارة المقالات",
    newArticle: "مقال جديد",
    editArticle: "تعديل المقال",
    deleteArticle: "حذف المقال",
    publishArticle: "نشر المقال",
    unpublishArticle: "إلغاء نشر المقال",
    articleEditor: "محرر المقال",
    articleTitle: "العنوان",
    titleAr: "العنوان (عربي)",
    titleEn: "العنوان (إنجليزي)",
    excerptAr: "المقتطف (عربي)",
    excerptEn: "المقتطف (إنجليزي)",
    bodyAr: "المحتوى (عربي)",
    bodyEn: "المحتوى (إنجليزي)",
    coverImageUrl: "رابط صورة الغلاف",
    coverAltAr: "النص البديل للصورة (عربي)",
    coverAltEn: "النص البديل للصورة (إنجليزي)",
    coverAltHint: "اختياري. إن تُرك فارغًا يُستخدم عنوان المقال كنص بديل للصورة.",
    errArticleCoverAlt: "النص البديل للصورة لا يزيد عن 300 حرف.",
    allServices: "جميع خدماتنا",
    branchDetails: "تفاصيل الفرع",
    coverUploadButton: "رفع صورة الغلاف",
    coverReplaceButton: "استبدال الصورة",
    coverRemoveButton: "إزالة الصورة",
    coverUploading: "جاري رفع الصورة...",
    coverHint: "JPG أو PNG أو WebP — حتى 5MB.",
    coverInvalidType: "نوع الصورة غير مدعوم. استخدم JPG أو PNG أو WebP.",
    coverTooLarge: "حجم الصورة يتجاوز 5MB.",
    coverUploadFailed: "تعذّر رفع الصورة. حاول مرة أخرى.",
    errArticleTitleEnRequired: "العنوان الإنجليزي مطلوب ولا يزيد عن 300 حرف.",
    errArticleExcerptEnRequired: "الملخص الإنجليزي مطلوب ولا يزيد عن 600 حرف.",
    errArticleBodyEn: "المحتوى الإنجليزي مطلوب.",
    slug: "المعرّف (slug)",
    published: "منشور",
    draft: "مسودة",
    articleCreated: "تم إنشاء المقال",
    errArticleTitleAr: "العنوان العربي مطلوب ولا يزيد عن 300 حرف.",
    errArticleTitleEn: "العنوان الإنجليزي لا يزيد عن 300 حرف.",
    errArticleExcerpt: "الملخص لا يزيد عن 600 حرف.",
    errArticleBodyAr: "المحتوى العربي مطلوب.",
    errArticleSlugInvalid:
      "الرابط يجب أن يتكون من 3 إلى 200 حرف: حروف إنجليزية صغيرة وأرقام وشرطات (-) فقط، بدون مسافات. مثال: ivf-basics",
    errArticleSlugTaken: "هذا الرابط مستخدم في مقال آخر. اختر رابطًا مختلفًا.",
    errArticleCoverInvalid:
      "رابط الغلاف يجب أن يبدأ بـ / (مثل /images/cover.jpg) أو يكون رابط https من موقع العيادة.",
    errArticleFixFields: "راجع الحقول المظللة بالأحمر ثم أعد المحاولة.",
    articleSlugHint:
      "حروف إنجليزية صغيرة وأرقام وشرطات فقط، بدون مسافات. اتركه فارغًا للتوليد التلقائي.",
    errForbidden: "ليس لديك صلاحية لتنفيذ هذا الإجراء.",
    errNotFound: "العنصر غير موجود، ربما تم حذفه.",
    notFoundBadge: "الصفحة غير موجودة",
    notFoundTitle: "عذرًا، تعذّر العثور على هذه الصفحة",
    notFoundMessage:
      "قد يكون الرابط الذي تبحث عنه قد تغيّر أو أُزيل. يمكنك العودة إلى الصفحة الرئيسية أو تصفّح المقالات الطبية للبحث عمّا تريد.",
    notFoundHomeCta: "العودة إلى الصفحة الرئيسية",
    notFoundArticlesCta: "تصفّح المقالات الطبية",
    notFoundArticlesTitle: "المقالات الطبية",
    notFoundArticlesDesc: "مقالات موثوقة في النساء والتوليد والحقن المجهري",
    notFoundBranchesTitle: "فروع العيادة",
    notFoundBranchesDesc: "عناوين وأرقام التواصل لأربعة فروع بالقاهرة",
    notFoundWhatsAppTitle: "احجز عبر واتساب",
    notFoundWhatsAppDesc: "راسلنا لحجز موعد أو للاستفسار عن أي خدمة",
    errTooMany: "محاولات كثيرة. انتظر قليلًا ثم أعد المحاولة.",
    errNetwork: "تعذّر الاتصال بالخادم. تحقق من الإنترنت ثم أعد المحاولة.",
    publishedOn: "تاريخ النشر",
    articleBy: "بواسطة",
    articleUpdated: "تم تحديث المقال",
    articleDeleted: "تم حذف المقال",
    confirmDeleteArticle: "تأكيد الحذف",
    confirmDeleteArticleMessage:
      "هل تريد بالتأكيد حذف هذا المقال؟ لا يمكن التراجع عن هذه الخطوة.",
    fieldRequired: "هذا الحقل مطلوب",
    close: "إغلاق",
    totalViews: "إجمالي المشاهدات",
    updatedAt: "آخر تحديث",
    delete: "حذف",
    resetPasswordTitle: "تعيين كلمة مرور جديدة",
    resetPasswordMsg: "اختر كلمة مرور جديدة لحسابك.",
    resetPasswordButton: "حفظ كلمة المرور",
    resetPasswordSaving: "جاري الحفظ...",
    resetPasswordSuccess: "تم تغيير كلمة المرور. يمكنك الآن تسجيل الدخول.",
    resetPasswordInvalidToken:
      "الرابط غير صالح أو منتهي الصلاحية. يرجى طلب رابط جديد.",
    resetPasswordWeak: "كلمة المرور الجديدة لا تستوفي المتطلبات.",
    newPassword: "كلمة المرور الجديدة",
    verificationBanner: "يرجى تأكيد بريدك الإلكتروني لتفعيل جميع مزايا الحساب.",
    verificationResendButton: "إعادة إرسال رابط التأكيد",
    verificationResend: "تم إرسال رابط التأكيد إلى بريدك الإلكتروني.",
    verificationSending: "جاري الإرسال...",
    verificationDismiss: "إخفاء التنبيه",
    // Register
    registerTitle: "إنشاء حساب جديد",
    registerMsg:
      "أنشئ حسابك للوصول إلى المحتوى الطبي، ومتابعة حالتك الطبية، والاطلاع على أحدث الأخبار والتحديثات.",
    registerButton: "إنشئ حساب",
    registerLoading: "جاري الإنشاء...",

    dontHaveAcc: "ليس لديك حساب؟",
    haveAcc: "لديك حساب بالفعل؟",
    // Form fields
    name: "الاسم",
    firstName: "الاسم الأول",
    middleName: "الاسم الثاني",
    lastName: "الاسم الأخير",
    fullName: "الاسم بالكامل",
    email: "البريد الإلكتروني",
    phone: "رقم الهاتف",
    phonePlaceholder: "01xxxxxxxxx",
    phoneInvalid: "يرجى إدخال رقم هاتف صحيح",
    password: "كلمة المرور",
    passwordNote: "(8 أحرف على الأقل)",
    confirmPassword: "تأكيد كلمة المرور",
    passwordInvalid:
      "يجب أن تحتوي كلمة المرور على 8 أحرف على الأقل، حرف كبير، حرف صغير، رقم، ورمز خاص من ! @ # $ % & _",
    passwordMismatch: "كلمتا المرور غير متطابقتين",
    // Dashboard and Settings
    users: "المستخدمون",
    payments: "طلبات الدفع",
    paymentMethods: "طرق الدفع",
    files: "الملفات",
    accessLogs: "سجل الاطلاع على الملفات",
    accessLogPatient: "المريض",
    accessLogFile: "الملف",
    accessLogViewedAt: "وقت الاطلاع",
    noAccessLogs: "لا توجد سجلات اطلاع بعد.",
    showAllAccessLogs: "عرض كل السجلات",
    loading: "جارى التحميل...",
    dashboard: "لوحة التحكم",
    clinicManagement: "إدارة العيادة",
    settings: "الإعدادات",
    logout: "تسجيل الخروج",

    // Profile
    backToProfile: "العودة إلى البروفايل",
    profile: "البروفايل",

    cancelSubscription: "إلغاء الاشتراك",
    activateSubscription: "تفعيل الاشتراك",
    deactivateProfile: "تعطيل الحساب",
    activateProfile: "تفعيل الحساب",
    confirmProfileDeactivation: "تأكيد تعطيل الحساب",
    confirmProfileActivation: "تأكيد تفعيل الحساب",
    profileWillBeDeactivated: "لن يتمكن المستخدم من تسجيل الدخول.",
    profileWillBeActivated: "سيتمكن المستخدم من تسجيل الدخول مرة أخرى.",
    profileDeactivated: "تم تعطيل الحساب",
    profileActivated: "تم تفعيل الحساب",
    cannotDeactivateSelf: "لا يمكنك تعطيل حسابك الحالي",
    accountActive: "نشط",
    accountInactive: "معطل",
    saveProfile: "حفظ التعديلات",
    profileUpdated: "تم تحديث الملف الشخصي",
    profileUpdateFailed: "فشل تحديث الملف الشخصي",
    phoneExists: "رقم الهاتف مستخدم بالفعل",
    myPayments: "مدفوعاتي",
    newPayment: "طلب دفع جديد",
    seeAllPayments: "عرض الكل",
    myFiles: "ملفاتي",
    bookAppointment: "حجز موعد",
    personalInfo: "البيانات الشخصية",
    editPersonalInfo: "تعديل البيانات الشخصية",
    backToUsers: "العودة للمستخدمين",
    back: "عودة",
    userProfile: "ملف المستخدم",
    accountStatus: "حالة الحساب",

    paymentCreated: "تم إنشاء طلب الدفع",
    paymentUpdated: "تم تحديث طلب الدفع",
    subscriptionActivated: "تم تفعيل الاشتراك",
    subscriptionCancelled: "تم إلغاء الاشتراك",
    noUsersFound: "لم يتم العثور على مستخدمين",
    noPaymentsFound: "لم يتم العثور على طلبات دفع",
    noFilesFound: "لم يتم العثور على ملفات",
    role: "الدور",
    paymentStatus: "حالة الدفع",
    verified: "تم التحقق",
    unverified: "غير موثق",
    actions: "الإجراءات",
    paymentMethodsLoadFailed: "فشل تحميل طرق الدفع",
    confirmSubscriptionActivation: "تأكيد تفعيل الاشتراك",
    confirmSubscriptionCancellation: "تأكيد إلغاء الاشتراك",
    subscriptionWillBeActivated:
      "سيتمكن المستخدم من الوصول إلى المحتوى المدفوع.",
    subscriptionWillBeCancelled: "سيفقد المستخدم الوصول إلى المحتوى المدفوع.",
    processing: "جارٍ المعالجة...",
    confirm: "تأكيد",
    cancel: "إلغاء",
    admin: "مسؤول",
    user: "مستخدم",
    doctor: "طبيب",
    paymentPending: "قيد الانتظار",
    paymentCompleted: "مكتمل",
    paymentMethodDisplayNameRequired: "اسم العرض مطلوب",
    paymentMethodUpdated: "تم تحديث طريقة الدفع",
    paymentMethodUpdateFailed: "فشل تحديث طريقة الدفع",
    paymentUpdateFailed: "فشل تحديث طلب الدفع",
    paymentMethodsNotFound: "لم يتم العثور على طرق الدفع",
    paymentMethod: "طريقة الدفع",
    paymentMethodDisplayName: "اسم طريقة الدفع المعروض",
    paymentMethodAccountNumber: "رقم حساب طريقة الدفع",
    paymentMethodStatus: "حالة طريقة الدفع",
    paymentMethodActions: "إجراءات طريقة الدفع",
    paymentMethodActive: "نشط (يظهر للمستخدمين)",
    paymentMethodInactive: "غير نشط (لا يظهر للمستخدمين)",
    paymentMethodActivate: "تفعيل طريقة الدفع",
    edit: " تعديل",
    saving: "جارى الحفظ...",
    save: "حفظ",
    cancelEdit: "إلغاء التعديل",
    paymentMethodAccountName: "اسم حساب طريقة الدفع",
    paymentMethodInstructions: "تعليمات طريقة الدفع",

    // Payments dashboard
    paymentRequestsLoadFailed: "فشل تحميل طلبات الدفع",
    screenshotLoadFailed: "فشل تحميل الصورة",
    requestApproved: "تمت الموافقة على الطلب",
    requestRejected: "تم رفض الطلب",
    approveFailed: "فشلت الموافقة",
    rejectFailed: "فشل الرفض",
    noPaymentRequestsFound: "لا توجد طلبات دفع",
    confirmApproval: "تأكيد الموافقة",
    confirmRejection: "تأكيد الرفض",
    approvalWillActivateSubscription:
      "سيتم تفعيل اشتراك المستخدم بعد الموافقة على الطلب.",
    rejectionWillDeclineRequest:
      "سيتم رفض طلب الدفع. يمكنك إضافة سبب اختياري للمستخدم.",
    userNoteOptional: "ملاحظة (اختياري)",
    userNotePlaceholder: "مثال: رقم مرجع التحويل…",
    adminNotesOptional: "ملاحظات الإدارة (اختياري)",
    adminNotePlaceholder: "ملاحظة للمستخدم...",
    rejectionReasonPlaceholder: "سبب الرفض...",
    executing: "جارى التنفيذ...",
    approveAction: "موافقة",
    rejectAction: "رفض",
    viewScreenshot: "عرض لقطة الشاشة",
    date: "التاريخ",
    notes: "ملاحظات",

    // Files dashboard
    filesLoadFailed: "فشل تحميل الملفات",
    selectPdfFile: "اختر ملف PDF",
    fileMustBePdf: "يجب أن يكون الملف PDF",
    fileSizeLimit: "حجم الملف يجب أن يكون أقل من 50 ميجابايت",
    selectPreviewFile: "اختر ملف المعاينة (صفحتان)",
    previewMustBePdf: "يجب أن يكون ملف المعاينة PDF",
    previewSizeLimit: "حجم ملف المعاينة يجب أن يكون أقل من 50 ميجابايت",
    fileUploadedSuccess: "تم رفع الملف بنجاح",
    fileUploadFailed: "فشل رفع الملف",
    deleteConfirm: "هل أنت متأكد من حذف هذا الملف؟",
    fileDeletedSuccess: "تم حذف الملف",
    fileDeleteFailed: "فشل حذف الملف",
    fileUpdatedSuccess: "تم تحديث الملف",
    fileUpdateFailed: "فشل تحديث الملف",
    uploadNewFile: "رفع ملف جديد",
    fileTitle: "عنوان الملف",
    fileDescription: "وصف الملف (اختياري)",
    selectFile: "اختر ملف",
    selectPreview: "اختر ملف المعاينة",
    paidContent: "محتوى مدفوع",
    uploadingFile: "جارى الرفع...",
    uploadFile: "رفع الملف",
    updateTitle: "تحديث العنوان",
    updateDescription: "تحديث الوصف",
    description: "الوصف",

    // Auth pages
    genericError: "حدث خطأ، حاول مرة أخرى",
    invalidCredentials: "البريد الإلكتروني أو كلمة المرور غير صحيحة",
    emailExists: "البريد الإلكتروني مستخدم بالفعل",
    emailPlaceholder: "example@email.com",
    passwordPlaceholder: "••••••••",
    accountCreatedSuccess:
      "تم استلام طلبك. يرجى التحقق من بريدك الإلكتروني لتأكيد الحساب.",
    tooManyAttempts:
      "محاولات كثيرة. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.",
    passwordRequirements: "متطلبات كلمة المرور",

    // Files pages
    medicalContent: "المحتوى الطبي",
    availableFiles: "الملفات المتاحة",
    fileLoadFailed: "فشل تحميل الملف",
    fileNotFound: "الملف غير موجود",
    backToFiles: "العودة إلى الملفات",
    loginToViewFile: "يجب تسجيل الدخول لعرض الملف",
    viewFile: "عرض الملف",
    paidContentOnly: "هذا المحتوى متاح للمشتركين فقط",
    requestSubscription: "اطلب تفعيل الاشتراك",

    // Appointments
    appointments: "المواعيد",
    comingSoon: "قريباً",
    comingSoonCopy:
      "من خلال هذه الصفحه سوف تستطيعي حجز موعدك مع الدكتور بشكل مباشر.",
    appointmentsManagement: "إدارة الحجز",
    age: "السن",
    appointment: "الموعد",
    status: "الحالة",
    deposit: "الإيداع",
    appointmentActions: "إجراءات الحجز",
    accept: "موافق",
    reject: "رفض",

    // Settings
    siteSettings: "إعدادات الموقع",
    manageSiteSettings: "إدارة إعدادات الموقع",
    general: "عام",
    controlRegistration: "تحكم في التسجيل والوصول العام إلى الموقع.",
    registrationEnabled: "التسجيل مفعل",
    allowNewUsers: "السماح للمستخدمين الجدد بإنشاء حسابات.",
    maintenanceMode: "وضع الصيانة",
    maintenanceModeDesc: "إظهار صفحة الصيانة العامة مؤقتًا.",
    clinic: "العيادة",
    clinicInfoDesc: "تحديث بيانات العيادة التي تظهر في الموقع.",
    clinicName: "اسم العيادة",
    enterClinicName: "أدخل اسم العيادة",
    whatsappNumber: "رقم واتساب العيادة",
    enterWhatsappNumber: "أدخل رقم واتساب",
    whatWillChange: "ماذا سيتغير؟",
    registrationEffect: "إمكانية إنشاء حسابات جديدة.",
    maintenanceEffect: "إظهار صفحة الصيانة لزوار الموقع (لا يؤثر على الإدارة).",
    clinicDetails: "اسم العيادة في الشريط العلوي والتذييل وصفحة التواصل.",
    whatsappContact: "رقم واتساب في جميع أزرار التواصل.",
    settingsDescription:
      "تُطبق التعديلات فورًا على الموقع وتُخزَّن في قاعدة البيانات.",
    settingsSaved: "تم حفظ الإعدادات بنجاح.",
    settingsUpdateFailed: "فشل حفظ الإعدادات، يرجى المحاولة مرة أخرى.",
    saveChanges: "حفظ التغييرات",

    // Payment my-requests
    loginToViewRequests: "يجب تسجيل الدخول لعرض طلباتك",
    noPaymentRequestsYet: "لم ترسل أي طلبات دفع بعد.",
    sendNewRequest: "إرسال طلب جديد",
    adminNotesLabel: "ملاحظات الإدارة",
    sentDate: "تاريخ الإرسال",

    // Payment request page
    selectPaymentMethod: "اختر طريقة الدفع",
    uploadPaymentScreenshot: "ارفع لقطة شاشة للتحويل",
    imageFormatRequired: "يجب أن تكون الصورة بصيغة JPEG أو PNG أو WebP",
    requestSubmittedSuccess: "تم إرسال الطلب بنجاح",
    requestSubmitFailed: "فشل إرسال الطلب",
    activateSubscriptionRequest: "طلب تفعيل الاشتراك",
    paymentInstructions:
      "ادفع بإحدى الطرق المتاحة لدى العيادة، ثم ارفع لقطة شاشة للتحويل. سيراجع الطلب فريق الإدارة ويفعّل اشتراكك بعد الموافقة.",
    noPaymentMethodsAvailable: "لا توجد طرق دفع متاحة حالياً.",
    accountNameLabel: "اسم الحساب:",
    accountNumberLabel: "رقم الحساب:",
    submittingRequest: "جارى الإرسال...",
    submitRequest: "إرسال الطلب",
    paid: "مدفوع",
    unpaid: "غير مدفوع",
    maintenanceMessage:
      "نقوم حالياً بأعمال صيانة وتحسينات. برجاء المحاولة مرة أخرى بعد قليل.",
    maintenance: "صيانة",
    // Verify Email
    verifyEmailTitle: "تأكيد البريد الإلكتروني",
    verifyEmailMsg: "اضغط على الزر أدناه لتأكيد بريدك الإلكتروني.",
    verifyEmailButton: "تأكيد بريدي الإلكتروني",
    verifyEmailLoading: "جارٍ التحقق...",
    verifyEmailSuccess: "تم تأكيد بريدك الإلكتروني. يمكنك الآن تسجيل الدخول.",
    verifyEmailError: "هذا الرابط غير صالح أو منتهي الصلاحية.",
    verifyEmailInvalid: "رابط التحقق غير صالح.",
  },

  en: {
    skip: "Skip to main content",
    nav: "Main navigation",
    menuOpen: "Open menu",
    menuClose: "Close menu",
    langSwitch: "Switch language",
    cta: "Book Appointment",
    ctaFull: "Book Your Appointment",
    ctaAria: "Book an appointment via WhatsApp",
    callUs: "Call Us",
    specialty: "Consultant OB/GYN & IVF Specialist",
    available: "Appointments Available",
    branches4: "4 Branches in Cairo",
    doctorName: "Dr. Mohamed Eldomiaty",
    doctorSub: "Consultant OB/GYN & IVF Specialist",
    trust1: "15+ Years Experience",
    trust2: "20000+ Successful Cases",
    trust3: "RCOG Member (UK)",
    aboutBadge: "About the Doctor",
    servicesBadge: "Our Services",
    servicesTitle: "Clinic",
    servicesHighlight: "Services",
    catAll: "All",
    cats: [
      "Fertility",
      "Delivery",
      "Pregnancy",
      "Surgery",
      "Treatment",
      "Diagnosis",
      "Prevention",
      "Cosmetic",
    ],
    videoBadge: "From the Clinic",
    videoTitle: "A Word from",
    videoHighlight: "the Doctor",
    videoDesc:
      "For every woman dreaming of a child, facing pregnancy challenges, currently pregnant, or preparing for delivery.",
    playVideo: "Play video",
    openFb: "Open on Facebook",
    branchesBadge: "Our Branches",
    branchesTitle: "We Are",
    branchesHighlight: "Close to You",
    branchesDesc: "Four conveniently located branches across Cairo.",
    directions: "Directions",
    bookBranch: "Book at this branch",
    contactNow: "Contact Us Now",
    contactDesc: "We are here to answer all your questions",
    whatsapp: "WhatsApp",
    testimonialsBadge: "Patient Reviews",
    // testimonialsTitle: "What Our",
    // testimonialsHighlight: "Patients Say",
    // testimonialsTitle: "Words from Those Who",
    // testimonialsHighlight: " Trust Us",
    testimonialsTitle: "Trusted by Many,",
    testimonialsHighlight: " Loved by More",
    testimonialsDesc:
      "Real reviews from patients who trusted us at the most important moments of their lives.",
    patient: "Patient",
    prevReview: "Previous review",
    nextReview: "Next review",
    page: "Page",
    contactBadge: "Contact Us",
    contactTitle: "We Are Here",
    contactHighlight: "For You",
    contactSubDesc:
      "Get in touch through your preferred channel to book an appointment.",
    whatsappLabel: "WhatsApp",
    phoneLabel: "Phone",
    addressLabel: "Address",
    addressValue: "Multiple branches — Cairo",
    emailLabel: "Email",
    followUs: "Follow Us",
    bookNow: "Book Your Appointment",
    bookDesc:
      "Contact us on WhatsApp or give us a call to book your appointment.",
    footerSub: "OB/GYN · Fertility · IVF",
    footerDesc:
      "Consultant OB/GYN, IVF & Laparoscopy, Kasr Al-Ainy Faculty of Medicine, Cairo University. Member of the Royal College of Obstetricians & Gynaecologists (UK) and the American Society for Reproductive Medicine.",
    ourBranches: "Our Branches",
    quickLinks: "Quick Links",
    copyright: "All rights reserved.",
    madeWith: "Made with",
    madeFor: "for Egyptian women's health",
    call: "Call",
    facebook: "Facebook",
    youtube: "YouTube",
    instagram: "Instagram",
    // Login
    loginTitle: "Login",
    loginMsg: "Enter your info to access your account",
    loginButton: "Login",
    loginLoading: "Logging in...",
    forgotPasswordLink: "Forgot your password?",
    forgotPasswordTitle: "Reset your password",
    forgotPasswordMsg:
      "Enter your email address and we will send you a password reset link.",
    forgotPasswordButton: "Send reset link",
    forgotPasswordSending: "Sending...",
    forgotPasswordSent:
      "If the address is registered, we have sent it a password reset link. The link is valid for 30 minutes.",
    backToLogin: "Back to login",
    // Site metadata (localized <head> in root layout + articles index)
    siteTitle: "Dr. Mohamed Eldomiaty | OB/GYN & IVF in Cairo",
    siteDescription:
      "Dr. Mohamed Eldomiaty's clinic for obstetrics, gynecology, IVF and endoscopy in Cairo. Book in New Cairo, Mohandessin, Nasr City or Madinaty.",
    articlesTitle: "Medical Articles | Dr. Mohamed Eldomiaty",
    articlesDescription:
      "Trusted, plain-language articles on obstetrics, gynecology, IVF, pregnancy care and delivery from Dr. Mohamed Eldomiaty's clinic in Cairo.",
    articlesPageTitle: "Medical Articles - Page {page} | Dr. Mohamed Eldomiaty",
    // Articles
    articles: "Articles",
    medicalArticles: "Medical Articles",
    noArticlesYet: "No published articles yet.",
    backToArticles: "Back to articles",
    breadcrumb: "Breadcrumb",
    pagination: "Pagination",
    home: "Home",
    articleAuthor: "By Dr. Mohamed Eldomiaty",
    articlePublishedOn: "Published",
    articleUpdatedOn: "Last updated",
    // Admin articles tab
    articlesManagement: "Articles Management",
    newArticle: "New Article",
    editArticle: "Edit article",
    deleteArticle: "Delete article",
    publishArticle: "Publish article",
    unpublishArticle: "Unpublish article",
    articleEditor: "Article editor",
    articleTitle: "Title",
    titleAr: "Title (Arabic)",
    titleEn: "Title (English)",
    excerptAr: "Excerpt (Arabic)",
    excerptEn: "Excerpt (English)",
    bodyAr: "Body (Arabic)",
    bodyEn: "Body (English)",
    coverImageUrl: "Cover image URL",
    coverAltAr: "Image alt text (Arabic)",
    coverAltEn: "Image alt text (English)",
    coverAltHint: "Optional. Leave empty to use the article title as the image alt text.",
    errArticleCoverAlt: "Image alt text must be at most 300 characters.",
    allServices: "All our services",
    branchDetails: "Branch details",
    coverUploadButton: "Upload cover image",
    coverReplaceButton: "Replace image",
    coverRemoveButton: "Remove image",
    coverUploading: "Uploading image...",
    coverHint: "JPG, PNG or WebP — up to 5MB.",
    coverInvalidType: "Unsupported image type. Use JPG, PNG or WebP.",
    coverTooLarge: "Image exceeds 5MB.",
    coverUploadFailed: "Failed to upload the image. Try again.",
    errArticleTitleEnRequired: "The English title is required (max 300 characters).",
    errArticleExcerptEnRequired: "The English excerpt is required (max 600 characters).",
    errArticleBodyEn: "The English body is required.",
    slug: "Slug",
    published: "Published",
    draft: "Draft",
    articleCreated: "Article created",
    errArticleTitleAr:
      "The Arabic title is required and must be at most 300 characters.",
    errArticleTitleEn: "The English title must be at most 300 characters.",
    errArticleExcerpt: "The excerpt must be at most 600 characters.",
    errArticleBodyAr: "The Arabic body is required.",
    errArticleSlugInvalid:
      "The URL slug must be 3–200 characters: lowercase English letters, digits and hyphens (-) only, no spaces. Example: ivf-basics",
    errArticleSlugTaken:
      "This URL slug is already used by another article. Choose a different one.",
    errArticleCoverInvalid:
      "The cover URL must start with / (e.g. /images/cover.jpg) or be an https link on the clinic's site.",
    errArticleFixFields: "Please fix the highlighted fields and try again.",
    articleSlugHint:
      "Lowercase English letters, digits and hyphens only, no spaces. Leave empty to auto-generate.",
    errForbidden: "You don't have permission to do this.",
    errNotFound: "This item was not found. It may have been deleted.",
    notFoundBadge: "Page not found",
    notFoundTitle: "Sorry, we couldn't find this page",
    notFoundMessage:
      "The link you're looking for may have changed or been removed. Head back to the homepage or browse our medical articles to find what you need.",
    notFoundHomeCta: "Back to homepage",
    notFoundArticlesCta: "Browse medical articles",
    notFoundArticlesTitle: "Medical articles",
    notFoundArticlesDesc: "Trusted articles on obstetrics, gynecology and IVF",
    notFoundBranchesTitle: "Clinic branches",
    notFoundBranchesDesc:
      "Addresses and contact details for our four Cairo branches",
    notFoundWhatsAppTitle: "Book via WhatsApp",
    notFoundWhatsAppDesc:
      "Message us to book an appointment or ask about any service",
    errTooMany: "Too many attempts. Please wait a moment and try again.",
    errNetwork:
      "Could not reach the server. Check your connection and try again.",
    publishedOn: "Published on",
    articleBy: "By",
    articleUpdated: "Article updated",
    articleDeleted: "Article deleted",
    confirmDeleteArticle: "Confirm delete",
    confirmDeleteArticleMessage:
      "Are you sure you want to delete this article? This cannot be undone.",
    fieldRequired: "This field is required",
    close: "Close",
    totalViews: "Total Views",
    updatedAt: "Updated at",
    delete: "Delete",
    resetPasswordTitle: "Choose a new password",
    resetPasswordMsg: "Set a new password for your account.",
    resetPasswordButton: "Save password",
    resetPasswordSaving: "Saving...",
    resetPasswordSuccess:
      "Your password has been changed. You can now sign in.",
    resetPasswordInvalidToken:
      "This link is invalid or has expired. Please request a new one.",
    resetPasswordWeak: "The new password does not meet the requirements.",
    newPassword: "New password",
    verificationBanner:
      "Please confirm your email address to unlock every account feature.",
    verificationResendButton: "Resend the confirmation link",
    verificationResend:
      "The confirmation link has been sent to your email address.",
    verificationSending: "Sending...",
    verificationDismiss: "Dismiss the notice",
    // Register
    registerTitle: "Create New Account",
    registerMsg:
      "Create an account to access exclusive medical content, manage your medical records, and stay updated with the latest news.",
    registerButton: "Register",
    registerLoading: "Registering...",

    dontHaveAcc: "Don't have an account?",
    haveAcc: "Already have an account?",
    // Form fields
    name: "Name",
    firstName: "First Name",
    middleName: "Middle Name",
    lastName: "Last Name",
    fullName: "Full Name",
    email: "Email",
    phone: "Phone",
    phonePlaceholder: "01xxxxxxxxx",
    phoneInvalid: "Please enter a valid phone number",
    password: "Password",
    confirmPassword: "Confirm Password",
    passwordNote: "(At least 8 characters)",
    passwordInvalid:
      "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character (! @ # $ % & _)",
    passwordMismatch: "Passwords do not match",
    // Dashboard and Settings
    users: "Users",
    payments: "Payments",
    paymentMethods: "Payment Methods",
    files: "Files",
    accessLogs: "File Access Log",
    accessLogPatient: "Patient",
    accessLogFile: "File",
    accessLogViewedAt: "Viewed at",
    noAccessLogs: "No access records yet.",
    showAllAccessLogs: "Show all logs",
    loading: "Loading...",
    dashboard: "Dashboard",
    clinicManagement: "Clinic Management",
    settings: "Settings",
    logout: "Logout",
    paymentCreated: "Payment request created",
    paymentUpdated: "Payment request updated",
    subscriptionActivated: "Subscription activated",
    subscriptionCancelled: "Subscription cancelled",
    noUsersFound: "No users found",
    noPaymentsFound: "No payment requests found",
    noFilesFound: "No files found",
    role: "Role",
    activateSubscription: "Activate Subscription",
    cancelSubscription: "Cancel Subscription",
    deactivateProfile: "Deactivate profile",
    activateProfile: "Activate profile",
    confirmProfileDeactivation: "Confirm profile deactivation",
    confirmProfileActivation: "Confirm profile activation",
    profileWillBeDeactivated: "The user will not be able to sign in.",
    profileWillBeActivated: "The user will be able to sign in again.",
    profileDeactivated: "Profile deactivated",
    profileActivated: "Profile activated",
    cannotDeactivateSelf: "You cannot deactivate your own account",
    accountActive: "Active",
    accountInactive: "Inactive",
    saveProfile: "Save changes",
    profileUpdated: "Profile updated",
    profileUpdateFailed: "Failed to update profile",
    phoneExists: "Phone number already in use",
    myPayments: "My payments",
    newPayment: "New payment request",
    seeAllPayments: "See all",
    myFiles: "My files",
    bookAppointment: "Book appointment",
    personalInfo: "Personal information",
    editPersonalInfo: "Edit personal information",
    backToUsers: "Back to users",
    back: "Back",
    userProfile: "User profile",
    accountStatus: "Account status",
    paymentStatus: "Payment Status",
    verified: "Verified",
    unverified: "Unverified",
    actions: "Actions",
    confirmSubscriptionActivation: "Confirm Subscription Activation",
    confirmSubscriptionCancellation: "Confirm Subscription Cancellation",
    subscriptionWillBeActivated:
      "The user will be able to access the paid content.",
    subscriptionWillBeCancelled:
      "The user will lose access to the paid content.",
    processing: "Processing...",
    confirm: "Confirm",
    cancel: "Cancel",
    admin: "Admin",
    user: "User",
    doctor: "Doctor",
    paymentPending: "Pending",
    paymentCompleted: "Completed",
    paymentMethodsLoadFailed: "Failed to load payment methods",
    paymentMethodDisplayNameRequired: "Payment method display name is required",
    paymentMethodUpdated: "Payment method updated",
    paymentMethodUpdateFailed: "Failed to update payment method",
    paymentUpdateFailed: "Failed to update payment request",
    paymentMethodsNotFound: "No payment methods found",
    paymentMethod: "Payment Method",
    paymentMethodDisplayName: "Payment Method Display Name",
    paymentMethodAccountNumber: "Payment Method Account Number",
    paymentMethodStatus: "Payment Method Status",
    paymentMethodActions: "Payment Method Actions",
    paymentMethodActive: "Active",
    paymentMethodInactive: "Inactive",
    paymentMethodActivate: "Activate Payment Method",
    edit: "Edit",
    saving: "Saving...",
    save: "Save",
    cancelEdit: "Cancel Edit",
    paymentMethodInstructions: "Payment Method Instructions",
    paymentMethodAccountName: "Payment Method Account Name",

    // Profile
    backToProfile: "Back To Profile",
    profile: "Profile",

    // Payments dashboard
    paymentRequestsLoadFailed: "Failed to load payment requests",
    screenshotLoadFailed: "Failed to load screenshot",
    requestApproved: "Request approved",
    requestRejected: "Request rejected",
    approveFailed: "Failed to approve",
    rejectFailed: "Failed to reject",
    noPaymentRequestsFound: "No payment requests found",
    confirmApproval: "Confirm approval",
    confirmRejection: "Confirm rejection",
    approvalWillActivateSubscription:
      "The user will be able to access the paid content.",
    rejectionWillDeclineRequest:
      "The payment request will be declined. You can add an optional reason for the user.",
    userNoteOptional: "Note (optional)",
    userNotePlaceholder: "e.g. transfer reference number…",
    adminNotesOptional: "Admin notes (optional)",
    adminNotePlaceholder: "Note for user...",
    rejectionReasonPlaceholder: "Reason for rejection...",
    executing: "Executing...",
    approveAction: "Approve",
    rejectAction: "Reject",
    viewScreenshot: "View screenshot",
    date: "Date",
    notes: "Notes",

    // Files dashboard
    filesLoadFailed: "Failed to load files",
    selectPdfFile: "Select a PDF file",
    fileMustBePdf: "The file must be a PDF",
    fileSizeLimit: "File size must be less than 50MB",
    selectPreviewFile: "Select a preview file (2 pages)",
    previewMustBePdf: "The preview file must be a PDF",
    previewSizeLimit: "Preview file size must be less than 50MB",
    fileUploadedSuccess: "File uploaded successfully",
    fileUploadFailed: "Failed to upload file",
    deleteConfirm: "Are you sure you want to delete this file?",
    fileDeletedSuccess: "File deleted",
    fileDeleteFailed: "Failed to delete file",
    fileUpdatedSuccess: "File updated",
    fileUpdateFailed: "Failed to update file",
    uploadNewFile: "Upload new file",
    fileTitle: "File title",
    fileDescription: "File description (optional)",
    selectFile: "Select file",
    selectPreview: "Select preview file",
    paidContent: "Paid content",
    uploadingFile: "Uploading...",
    uploadFile: "Upload file",
    updateTitle: "Update title",
    updateDescription: "Update description",
    description: "Description",

    // Auth pages
    genericError: "An error occurred. Please try again.",
    invalidCredentials: "Incorrect email or password",
    emailExists: "Email already exists",
    emailPlaceholder: "example@email.com",
    passwordPlaceholder: "••••••••",
    accountCreatedSuccess:
      "Request received. Please check your email to confirm your account.",
    tooManyAttempts: "Too many attempts. Please wait a moment and try again.",
    passwordRequirements: "Password requirements",

    // Files pages
    medicalContent: "Medical content",
    availableFiles: "Available Files",
    fileLoadFailed: "Failed to load file",
    fileNotFound: "File not found",
    backToFiles: "Back to files",
    loginToViewFile: "You must log in to view this file",
    viewFile: "View file",
    paidContentOnly: "This content is available for subscribers only",
    requestSubscription: "Request subscription activation",

    // Appointments
    appointments: "Appointments",
    comingSoon: "Coming Soon",
    comingSoonCopy:
      "Through this page you will be able to book an appointment with the doctor directly.",
    appointmentsManagement: "Appointments Management",
    age: "Age",
    appointment: "Appointment",
    status: "Status",
    deposit: "Deposit",
    appointmentActions: "Appointment actions",
    accept: "Accept",
    reject: "Reject",

    // Settings
    siteSettings: "Site Settings",
    manageSiteSettings: "Manage Site Settings",
    general: "General",
    controlRegistration: "Control registration and the site availability.",
    registrationEnabled: "Registration Enabled",
    allowNewUsers: "Allow new users to create accounts.",
    maintenanceMode: "Maintenance Mode",
    maintenanceModeDesc: "Temporarily show the public maintenance page.",
    clinic: "Clinic",
    clinicInfoDesc: "Update the clinic information shown throughout the site.",
    clinicName: "Clinic Name",
    enterClinicName: "Enter clinic name",
    whatsappNumber: "WhatsApp Number",
    enterWhatsappNumber: "Enter WhatsApp number",
    whatWillChange: "What will change?",
    registrationEffect: "Whether new accounts can be created.",
    maintenanceEffect:
      "Shows the maintenance page to visitors (admins are unaffected).",
    clinicDetails: "The clinic name in the navbar, footer and contact card.",
    whatsappContact: "The WhatsApp number behind every contact button.",
    settingsDescription:
      "Changes are applied to the site immediately and stored in the database.",
    settingsSaved: "Settings saved successfully.",
    settingsUpdateFailed: "Failed to save settings. Please try again.",
    saveChanges: "Save Changes",

    // Payment my-requests
    loginToViewRequests: "You must log in to view your requests",
    noPaymentRequestsYet: "You haven't sent any payment requests yet.",
    sendNewRequest: "Send new request",
    adminNotesLabel: "Admin notes",
    sentDate: "Sent date",

    // Payment request page
    selectPaymentMethod: "Select a payment method",
    uploadPaymentScreenshot: "Upload payment screenshot",
    imageFormatRequired: "The image must be in JPEG, PNG, or WebP format",
    requestSubmittedSuccess: "Request submitted successfully",
    requestSubmitFailed: "Failed to submit request",
    activateSubscriptionRequest: "Activate Subscription Request",
    paymentInstructions:
      "Pay using one of the available methods at the clinic, then upload a screenshot of the transfer. The management team will review and activate your subscription after approval.",
    noPaymentMethodsAvailable: "No payment methods available currently.",
    accountNameLabel: "Account name:",
    accountNumberLabel: "Account number:",
    submittingRequest: "Submitting...",
    submitRequest: "Submit request",
    paid: "Paid",
    unpaid: "Unpaid",
    maintenanceMessage:
      "We are currently performing maintenance and updates. Please try again later.",
    maintenance: "Maintenance",
    // Verify Email
    verifyEmailTitle: "Verify your email",
    verifyEmailMsg: "Click the button below to confirm your email address.",
    verifyEmailButton: "Confirm my email",
    verifyEmailLoading: "Verifying...",
    verifyEmailSuccess: "Your email has been verified. You can now log in.",
    verifyEmailError: "This link is invalid or has expired.",
    verifyEmailInvalid: "Invalid verification link.",
  },
} as const;

// export type UIStrings = typeof UI.ar;

export const resources = {
  ar: {
    hero: {
      title: "دكتور محمد الدمياطي.. أشطر دكتور نسا في مصر",
      subtitle:
        "خلف كل رحلة شفاء ناجحة، وكل حلم أمومة يتحقق بعد طول انتظار، تقف رعاية طبية مخلصة نابعة من القلب، مدعومة بأعلى الدرجات العلمية، والاعترافات القياسية والخبرات الدولية.",
    },
    about: {
      bio_0:
        "يُعد الأستاذ الدكتور محمد الدمياطي، أستاذ واستشاري أمراض النساء والتوليد بـ كلية طب جامعة القاهرة (القصر العيني)، وزميل الجمعية الملكية بإنجلترا، وعضو الجمعية الأمريكية للخصوبة وتأخر الإنجاب، الاسم الأول والأبرز في مجاله. بفضل مسيرته الأكاديمية الاستثنائية، فاز الدكتور محمد الدمياطي بالعديد من الجوائز العالمية، كما تُوج",
      bio_1: "بجائزة موسوعة جينيس",
      bio_2: "للأرقام القياسية بشهادة",
      bio_3:
        "أفضل دكتور أمراض نساء على مستوى العالم، لينفرد بمكانته كـ أشطر دكتور نسا في مصر",
      bio_4:
        "، محققاً أعلى نسب نجاح مسجلة دولياً ومجسداً الكفاءة الطبية والتعاطف الإنساني.",
      intro:
        "نؤمن في عياداتنا بأن رحلة العلاج والتعافي تبدأ من دقة التشخيص المطلقة. لذلك، ننفرد بتجهيز عياداتنا بـ أحدث الأجهزة والتقنيات الطبية المتطورة في العالم، لنقدم للمرأة العربية رعاية فائقة وموزونة تشمل كافة التخصصات الدقيقة بنفس القدر من الأهمية والريادة:",
    },
    services: {
      endoscopy: {
        title: "دقة التشخيص والمناظير النسائية",
        description:
          "نعتمد على أحدث مناظير البطن والرحم الألمانية لتشخيص وعلاج الحالات بدقة متناهية، وبأقل تداخل جراحي لضمان أسرع فترة تعافي وأعلى مستويات الأمان.",
      },
      icsi: {
        title: "الحقن المجهري وتأخر الإنجاب",
        description:
          "نرافقك خطوة بخطوة لتحقيق حلم الأمومة، عبر تطبيق أحدث بروتوكولات الإخصاب المساعد وأجود بيئات المختبرات العالمية، مما يسجل أعلى نسب نجاح في الحالات المستعصية عالمياً.",
      },
      oncology: {
        title: "أورام النساء وجراحاتها",
        description:
          "تخصص دقيق في الكشف المبكر والتعامل الجراحي والتحفظي الآمن مع الأورام الليفية والسرطانية، مع الحفاظ الكامل على سلامة وصحة الحالة وصحتها الإنجابية.",
      },
      highRiskPregnancy: {
        title: "رعاية الحمل الحرج والولادة بدون ألم",
        description:
          "حماية فائقة للأمهات والأجنة في الحالات الطبية المعقدة وتسمم الحمل، وتتويج هذه الرحلة الصعبة بـ تجربة ولادة آمنة ومريحة تماماً بدون ألم بأحدث التقنيات الطبية والمسكنات المتطورة.",
      },
    },
    vision: {
      title: "رؤيتنا",
      description:
        "صحتكِ وحلمكِ هما أمانتنا الأسمى. نحن لا نقدم مجرد علاج طبي، بل نمنحكِ الأمان والراحة المدعومين بجوائز دولية وعلم متجدد، لنكون دائماً الخيار الأول لسلامتكِ وسلامة عائلتكِ.",
    },
  },
  en: {
    hero: {
      title:
        "Dr. Mohamed Eldomiaty.. The Top Gynecologist and Obstetrician in Egypt",
      subtitle:
        "Behind every successful recovery and every dream of motherhood realized after long anticipation stands dedicated care from the heart, backed by the highest academic degrees, record-breaking recognitions, and international expertise.",
    },
    about: {
      bio_0:
        "Professor Dr. Mohamed Eldomiaty—Professor and Consultant of Obstetrics and Gynecology at the Faculty of Medicine, Cairo University (Kasr Al-Ainy), Fellow of the Royal Society in England, and Member of the American Society for Reproductive Medicine—is the premier and most prominent name in his field. Thanks to his exceptional academic and clinical career, Dr. Mohamed Eldomiaty has won numerous international awards and earned a Guinness World Records title as the best gynecologist in the world, solidifying his position as the top gynecologist in Egypt, achieving the highest internationally recorded success rates while perfectly blending medical excellence with human empathy.",
      bio_1: "",
      bio_2: "",
      bio_3: "",
      bio_4: "",
      intro:
        "We believe that the journey of treatment and recovery begins with absolute diagnostic accuracy. Therefore, our clinics are exclusively equipped with the latest advanced medical devices and technologies in the world, offering Arab women well-balanced, top-tier care across all subspecialties with equal importance and leadership:",
    },
    services: {
      endoscopy: {
        title: "Accurate Diagnosis and Advanced Gynecological Endoscopy",
        description:
          "We rely on the latest German laparoscopes and hysteroscopes to diagnose and treat conditions with utmost precision and minimal surgical intervention, ensuring the fastest recovery times and the highest safety levels.",
      },
      icsi: {
        title: "ICSI and Infertility Treatment",
        description:
          "We walk with you step-by-step to realize your dream of motherhood, applying the latest assisted reproduction protocols and utilizing world-class laboratory environments, which register the highest success rates globally even for complex cases.",
      },
      oncology: {
        title: "Gynecological Oncology and Surgery",
        description:
          "A precise specialty in early detection, as well as the safe surgical and conservative management of uterine fibroids and cancerous tumors, while fully preserving the patient's well-being and reproductive health.",
      },
      highRiskPregnancy: {
        title: "High-Risk Pregnancy Care and Painless Delivery",
        description:
          "Superior protection for mothers and fetuses in complex medical cases and preeclampsia, crowning this challenging journey with a completely safe and comfortable painless delivery experience using the latest medical techniques and advanced analgesia.",
      },
    },
    vision: {
      title: "Our Vision",
      description:
        "Your health and your dream are our highest trust. We do not just provide medical treatment; we grant you peace of mind and comfort backed by international awards and ever-evolving science, ensuring we remain the first choice for your safety and the safety of your family.",
    },
  },
};
