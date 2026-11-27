import { LocationDivision } from '../types';

export const BANGLADESH_DIVISIONS: LocationDivision[] = [
  {
    id: 'div-dhaka',
    nameEn: 'Dhaka',
    nameBn: 'ঢাকা',
    isActive: true,
    districts: [
      {
        id: 'dist-dhaka',
        nameEn: 'Dhaka',
        nameBn: 'ঢাকা',
        isActive: true,
        upazilas: [
          {
            id: 'upz-savar',
            nameEn: 'Savar',
            nameBn: 'সাভার',
            isActive: true,
            areas: [
              { id: 'ar-nabinagar', nameEn: 'Nabinagar', nameBn: 'নবীনগর', isActive: true },
              { id: 'ar-ashulia', nameEn: 'Ashulia', nameBn: 'আশুলিয়া', isActive: true },
              { id: 'ar-savar-bazar', nameEn: 'Savar Bazar Bus Stand', nameBn: 'সাভার বাজার বাসস্ট্যান্ড', isActive: true },
              { id: 'ar-hemayetpur', nameEn: 'Hemayetpur', nameBn: 'হেমায়েতপুর', isActive: true },
              { id: 'ar-baipail', nameEn: 'Baipail', nameBn: 'বাইপাইল', isActive: true },
              { id: 'ar-zirani', nameEn: 'Zirani Bazar', nameBn: 'জিরানী বাজার', isActive: true },
            ],
          },
          {
            id: 'upz-dhanmondi',
            nameEn: 'Dhanmondi',
            nameBn: 'ধানমন্ডি',
            isActive: true,
            areas: [
              { id: 'ar-dhan-27', nameEn: 'Dhanmondi 27 / 15', nameBn: 'ধানমন্ডি ২৭ / ১৫', isActive: true },
              { id: 'ar-jigatala', nameEn: 'Jigatala', nameBn: 'জিগাতলা', isActive: true },
              { id: 'ar-kalabagan', nameEn: 'Kalabagan', nameBn: 'কলাবাগান', isActive: true },
              { id: 'ar-shankar', nameEn: 'Shankar', nameBn: 'শংকর', isActive: true },
            ],
          },
          {
            id: 'upz-gulshan',
            nameEn: 'Gulshan',
            nameBn: 'গুলশান',
            isActive: true,
            areas: [
              { id: 'ar-gulshan-1', nameEn: 'Gulshan 1', nameBn: 'গুলশান ১', isActive: true },
              { id: 'ar-gulshan-2', nameEn: 'Gulshan 2', nameBn: 'গুলশান ২', isActive: true },
              { id: 'ar-banani', nameEn: 'Banani', nameBn: 'বনানী', isActive: true },
              { id: 'ar-baridhara', nameEn: 'Baridhara', nameBn: 'বারিধারা', isActive: true },
            ],
          },
          {
            id: 'upz-uttara',
            nameEn: 'Uttara',
            nameBn: 'উত্তরা',
            isActive: true,
            areas: [
              { id: 'ar-utt-1-7', nameEn: 'Sector 1 - 7', nameBn: 'সেক্টর ১ - ৭', isActive: true },
              { id: 'ar-utt-8-14', nameEn: 'Sector 8 - 14', nameBn: 'সেক্টর ৮ - ১৪', isActive: true },
              { id: 'ar-diabari', nameEn: 'Diabari', nameBn: 'দিয়াবাড়ি', isActive: true },
              { id: 'ar-airport', nameEn: 'Airport / Kawlar', nameBn: 'এয়ারপোর্ট / কাওলার', isActive: true },
            ],
          },
          {
            id: 'upz-mirpur',
            nameEn: 'Mirpur',
            nameBn: 'মিরপুর',
            isActive: true,
            areas: [
              { id: 'ar-mirpur-1', nameEn: 'Mirpur 1', nameBn: 'মিরপুর ১', isActive: true },
              { id: 'ar-mirpur-10', nameEn: 'Mirpur 10', nameBn: 'মিরপুর ১০', isActive: true },
              { id: 'ar-mirpur-12', nameEn: 'Mirpur 12 / Pallabi', nameBn: 'মিরপুর ১২ / পল্লবী', isActive: true },
              { id: 'ar-kazipara', nameEn: 'Kazipara / Shewrapara', nameBn: 'কাজীপাড়া / শেওড়াপাড়া', isActive: true },
            ],
          },
          {
            id: 'upz-mohammadpur',
            nameEn: 'Mohammadpur',
            nameBn: 'মোহাম্মদপুর',
            isActive: true,
            areas: [
              { id: 'ar-lalmatia', nameEn: 'Lalmatia', nameBn: 'লালমাটিয়া', isActive: true },
              { id: 'ar-bosila', nameEn: 'Bosila', nameBn: 'বছিলা', isActive: true },
              { id: 'ar-adabor', nameEn: 'Adabor', nameBn: 'আদাবর', isActive: true },
            ],
          },
          {
            id: 'upz-motijheel',
            nameEn: 'Motijheel & Paltan',
            nameBn: 'মতিঝিল ও পল্টন',
            isActive: true,
            areas: [
              { id: 'ar-motijheel', nameEn: 'Motijheel Commercial Area', nameBn: 'মতিঝিল বাণিজ্যিক এলাকা', isActive: true },
              { id: 'ar-paltan', nameEn: 'Paltan / Kakrail', nameBn: 'পল্টন / কাকরাইল', isActive: true },
              { id: 'ar-khilgaon', nameEn: 'Khilgaon', nameBn: 'খিলগাঁও', isActive: true },
            ],
          },
        ],
      },
      {
        id: 'dist-gazipur',
        nameEn: 'Gazipur',
        nameBn: 'গাজীপুর',
        isActive: true,
        upazilas: [
          {
            id: 'upz-tongi',
            nameEn: 'Tongi',
            nameBn: 'টঙ্গী',
            isActive: true,
            areas: [
              { id: 'ar-college-gate', nameEn: 'College Gate', nameBn: 'কলেজ গেট', isActive: true },
              { id: 'ar-station-road', nameEn: 'Station Road', nameBn: 'স্টেশন রোড', isActive: true },
              { id: 'ar-cherag-ali', nameEn: 'Cherag Ali', nameBn: 'চেরাগ আলী', isActive: true },
            ],
          },
          {
            id: 'upz-gazipur-sadar',
            nameEn: 'Gazipur Sadar',
            nameBn: 'গাজীপুর সদর',
            isActive: true,
            areas: [
              { id: 'ar-joydebpur', nameEn: 'Joydebpur', nameBn: 'জয়দেবপুর', isActive: true },
              { id: 'ar-chowrasta', nameEn: 'Chandona Chowrasta', nameBn: 'চান্দনা চৌরাস্তা', isActive: true },
            ],
          },
          {
            id: 'upz-kaliakoir',
            nameEn: 'Kaliakoir',
            nameBn: 'কালিয়াকৈর',
            isActive: true,
            areas: [
              { id: 'ar-chandra', nameEn: 'Chandra', nameBn: 'চন্দ্রা', isActive: true },
              { id: 'ar-shafipur', nameEn: 'Shafipur', nameBn: 'সফিপুর', isActive: true },
            ],
          },
        ],
      },
      {
        id: 'dist-narayanganj',
        nameEn: 'Narayanganj',
        nameBn: 'নারায়ণগঞ্জ',
        isActive: true,
        upazilas: [
          {
            id: 'upz-nganj-sadar',
            nameEn: 'Narayanganj Sadar',
            nameBn: 'নারায়ণগঞ্জ সদর',
            isActive: true,
            areas: [
              { id: 'ar-chashara', nameEn: 'Chashara', nameBn: 'চাষাড়া', isActive: true },
              { id: 'ar-fatullah', nameEn: 'Fatullah', nameBn: 'ফতুল্লা', isActive: true },
            ],
          },
          {
            id: 'upz-rupganj',
            nameEn: 'Rupganj',
            nameBn: 'রূপগঞ্জ',
            isActive: true,
            areas: [
              { id: 'ar-bhulta', nameEn: 'Bhulta Gausia', nameBn: 'ভুলতা গাউছিয়া', isActive: true },
              { id: 'ar-kanchan', nameEn: 'Kanchan', nameBn: 'কাঞ্চন', isActive: true },
            ],
          },
        ],
      },
      {
        id: 'dist-tangail',
        nameEn: 'Tangail',
        nameBn: 'টাঙ্গাইল',
        isActive: true,
        upazilas: [
          {
            id: 'upz-tangail-sadar',
            nameEn: 'Tangail Sadar',
            nameBn: 'টাঙ্গাইল সদর',
            isActive: true,
            areas: [
              { id: 'ar-kagmari', nameEn: 'Kagmari', nameBn: 'কাগমারা', isActive: true },
              { id: 'ar-santosh', nameEn: 'Santosh', nameBn: 'সন্তোষ', isActive: true },
            ],
          },
          {
            id: 'upz-mirzapur',
            nameEn: 'Mirzapur',
            nameBn: 'মির্জাপুর',
            isActive: true,
            areas: [
              { id: 'ar-mirzapur-bazar', nameEn: 'Mirzapur Bazar', nameBn: 'মির্জাপুর বাজার', isActive: true },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'div-chattogram',
    nameEn: 'Chattogram',
    nameBn: 'চট্টগ্রাম',
    isActive: true,
    districts: [
      {
        id: 'dist-chattogram',
        nameEn: 'Chattogram',
        nameBn: 'চট্টগ্রাম',
        isActive: true,
        upazilas: [
          {
            id: 'upz-panchlaish',
            nameEn: 'Panchlaish & GEC',
            nameBn: 'পাঁচলাইশ ও জিইসি',
            isActive: true,
            areas: [
              { id: 'ar-gec', nameEn: 'GEC Circle', nameBn: 'জিইসি মোড়', isActive: true },
              { id: 'ar-nasirabad', nameEn: 'Nasirabad Housing', nameBn: 'নাসিরাবাদ হাউজিং', isActive: true },
              { id: 'ar-muradpur', nameEn: 'Muradpur', nameBn: 'মুরাদপুর', isActive: true },
            ],
          },
          {
            id: 'upz-double-mooring',
            nameEn: 'Double Mooring & Agrabad',
            nameBn: 'ডবলমুরিং ও আগ্রাবাদ',
            isActive: true,
            areas: [
              { id: 'ar-agrabad', nameEn: 'Agrabad Commercial Area', nameBn: 'আগ্রাবাদ বাণিজ্যিক এলাকা', isActive: true },
              { id: 'ar-halishahar', nameEn: 'Halishahar', nameBn: 'হালিশহর', isActive: true },
            ],
          },
          {
            id: 'upz-kotwali-ctg',
            nameEn: 'Kotwali',
            nameBn: 'কোতোয়ালী',
            isActive: true,
            areas: [
              { id: 'ar-anderkilla', nameEn: 'Anderkilla', nameBn: 'আন্দরকিল্লা', isActive: true },
              { id: 'ar-chawkbazar-ctg', nameEn: 'Chawkbazar', nameBn: 'চকবাজার', isActive: true },
            ],
          },
        ],
      },
      {
        id: 'dist-coxsbazar',
        nameEn: "Cox's Bazar",
        nameBn: 'কক্সবাজার',
        isActive: true,
        upazilas: [
          {
            id: 'upz-coxs-sadar',
            nameEn: "Cox's Bazar Sadar",
            nameBn: 'কক্সবাজার সদর',
            isActive: true,
            areas: [
              { id: 'ar-kolatoli', nameEn: 'Kolatoli', nameBn: 'কলাতলী', isActive: true },
              { id: 'ar-link-road', nameEn: 'Link Road', nameBn: 'লিংক রোড', isActive: true },
            ],
          },
          {
            id: 'upz-teknaf',
            nameEn: 'Teknaf',
            nameBn: 'টেকনাফ',
            isActive: true,
            areas: [
              { id: 'ar-teknaf-bazar', nameEn: 'Teknaf Town', nameBn: 'টেকনাফ শহর', isActive: true },
            ],
          },
        ],
      },
      {
        id: 'dist-cumilla',
        nameEn: 'Cumilla',
        nameBn: 'কুমিল্লা',
        isActive: true,
        upazilas: [
          {
            id: 'upz-cumilla-sadar',
            nameEn: 'Cumilla Adarsha Sadar',
            nameBn: 'কুমিল্লা আদর্শ সদর',
            isActive: true,
            areas: [
              { id: 'ar-kandirpar', nameEn: 'Kandirpar', nameBn: 'কান্দিরপাড়', isActive: true },
              { id: 'ar-tomchom', nameEn: 'Tomchom Bridge', nameBn: 'টমছম ব্রিজ', isActive: true },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'div-rajshahi',
    nameEn: 'Rajshahi',
    nameBn: 'রাজশাহী',
    isActive: true,
    districts: [
      {
        id: 'dist-rajshahi',
        nameEn: 'Rajshahi',
        nameBn: 'রাজশাহী',
        isActive: true,
        upazilas: [
          {
            id: 'upz-boalia',
            nameEn: 'Boalia',
            nameBn: 'বোয়ালিয়া',
            isActive: true,
            areas: [
              { id: 'ar-shaheb-bazar', nameEn: 'Shaheb Bazar', nameBn: 'সাহেব বাজার', isActive: true },
              { id: 'ar-upashahar-raj', nameEn: 'Upashahar', nameBn: 'উপশহর', isActive: true },
            ],
          },
          {
            id: 'upz-motihar',
            nameEn: 'Motihar',
            nameBn: 'মতিহার',
            isActive: true,
            areas: [
              { id: 'ar-talaimari', nameEn: 'Talaimari', nameBn: 'তালাইমারী', isActive: true },
              { id: 'ar-binodpur', nameEn: 'Binodpur', nameBn: 'বিনোদপুর', isActive: true },
            ],
          },
        ],
      },
      {
        id: 'dist-bogura',
        nameEn: 'Bogura',
        nameBn: 'বগুড়া',
        isActive: true,
        upazilas: [
          {
            id: 'upz-bogura-sadar',
            nameEn: 'Bogura Sadar',
            nameBn: 'বগুড়া সদর',
            isActive: true,
            areas: [
              { id: 'ar-satmatha', nameEn: 'Satmatha', nameBn: 'সাতমাথা', isActive: true },
              { id: 'ar-jaleswaritola', nameEn: 'Jaleswaritola', nameBn: 'জলেশ্বরীতলা', isActive: true },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'div-khulna',
    nameEn: 'Khulna',
    nameBn: 'খুলনা',
    isActive: true,
    districts: [
      {
        id: 'dist-khulna',
        nameEn: 'Khulna',
        nameBn: 'খুলনা',
        isActive: true,
        upazilas: [
          {
            id: 'upz-sonadanga',
            nameEn: 'Sonadanga',
            nameBn: 'সোনাডাঙ্গা',
            isActive: true,
            areas: [
              { id: 'ar-shibbari', nameEn: 'Shibbari More', nameBn: 'শিববাড়ি মোড়', isActive: true },
              { id: 'ar-nirala', nameEn: 'Nirala Residential', nameBn: 'নিরালা আবাসিক', isActive: true },
            ],
          },
          {
            id: 'upz-khalishpur',
            nameEn: 'Khalishpur',
            nameBn: 'খালিশপুর',
            isActive: true,
            areas: [
              { id: 'ar-mujganni', nameEn: 'Mujganni', nameBn: 'মুজগুন্নি', isActive: true },
            ],
          },
        ],
      },
      {
        id: 'dist-jashore',
        nameEn: 'Jashore',
        nameBn: 'যশোর',
        isActive: true,
        upazilas: [
          {
            id: 'upz-jashore-sadar',
            nameEn: 'Jashore Sadar',
            nameBn: 'যশোর সদর',
            isActive: true,
            areas: [
              { id: 'ar-daratana', nameEn: 'Daratana', nameBn: 'দড়াটানা', isActive: true },
              { id: 'ar-chachra', nameEn: 'Chachra', nameBn: 'চাঁচড়া', isActive: true },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'div-barishal',
    nameEn: 'Barishal',
    nameBn: 'বরিশাল',
    isActive: true,
    districts: [
      {
        id: 'dist-barishal',
        nameEn: 'Barishal',
        nameBn: 'বরিশাল',
        isActive: true,
        upazilas: [
          {
            id: 'upz-barishal-sadar',
            nameEn: 'Barishal Sadar',
            nameBn: 'বরিশাল সদর',
            isActive: true,
            areas: [
              { id: 'ar-nathullabad', nameEn: 'Nathullabad', nameBn: 'নথুল্লাবাদ', isActive: true },
              { id: 'ar-rupatali', nameEn: 'Rupatali', nameBn: 'রূপাতলী', isActive: true },
              { id: 'ar-sadar-road', nameEn: 'Sadar Road', nameBn: 'সদর রোড', isActive: true },
            ],
          },
        ],
      },
      {
        id: 'dist-patuakhali',
        nameEn: 'Patuakhali',
        nameBn: 'পটুয়াখালী',
        isActive: true,
        upazilas: [
          {
            id: 'upz-patuakhali-sadar',
            nameEn: 'Patuakhali Sadar',
            nameBn: 'পটুয়াখালী সদর',
            isActive: true,
            areas: [
              { id: 'ar-chawk-bazar-pat', nameEn: 'New Market / Chowrasta', nameBn: 'নিউ মার্কেট / চৌরাস্তা', isActive: true },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'div-sylhet',
    nameEn: 'Sylhet',
    nameBn: 'সিলেট',
    isActive: true,
    districts: [
      {
        id: 'dist-sylhet',
        nameEn: 'Sylhet',
        nameBn: 'সিলেট',
        isActive: true,
        upazilas: [
          {
            id: 'upz-sylhet-sadar',
            nameEn: 'Sylhet Sadar',
            nameBn: 'সিলেট সদর',
            isActive: true,
            areas: [
              { id: 'ar-zindabazar', nameEn: 'Zindabazar', nameBn: 'জিন্দাবাজার', isActive: true },
              { id: 'ar-amberkhana', nameEn: 'Amberkhana', nameBn: 'আম্বরখানা', isActive: true },
              { id: 'ar-shibganj-syl', nameEn: 'Shibganj', nameBn: 'শিবগঞ্জ', isActive: true },
            ],
          },
          {
            id: 'upz-dakshin-surma',
            nameEn: 'Dakshin Surma',
            nameBn: 'দক্ষিণ সুরমা',
            isActive: true,
            areas: [
              { id: 'ar-humayun-chattar', nameEn: 'Humayun Rashid Chattar', nameBn: 'হুমায়ুন রশীদ চত্বর', isActive: true },
            ],
          },
        ],
      },
      {
        id: 'dist-moulvibazar',
        nameEn: 'Moulvibazar',
        nameBn: 'মৌলভীবাজার',
        isActive: true,
        upazilas: [
          {
            id: 'upz-sreemangal',
            nameEn: 'Sreemangal',
            nameBn: 'শ্রীমঙ্গল',
            isActive: true,
            areas: [
              { id: 'ar-sreemangal-town', nameEn: 'Sreemangal Town', nameBn: 'শ্রীমঙ্গল শহর', isActive: true },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'div-rangpur',
    nameEn: 'Rangpur',
    nameBn: 'রংপুর',
    isActive: true,
    districts: [
      {
        id: 'dist-rangpur',
        nameEn: 'Rangpur',
        nameBn: 'রংপুর',
        isActive: true,
        upazilas: [
          {
            id: 'upz-rangpur-sadar',
            nameEn: 'Rangpur Sadar',
            nameBn: 'রংপুর সদর',
            isActive: true,
            areas: [
              { id: 'ar-jahaj-company', nameEn: 'Jahaj Company More', nameBn: 'জাহাজ কোম্পানি মোড়', isActive: true },
              { id: 'ar-lalbag-rng', nameEn: 'Lalbag / Begum Rokeya Univ', nameBn: 'লালবাগ', isActive: true },
            ],
          },
        ],
      },
      {
        id: 'dist-dinajpur',
        nameEn: 'Dinajpur',
        nameBn: 'দিনাজপুর',
        isActive: true,
        upazilas: [
          {
            id: 'upz-dinajpur-sadar',
            nameEn: 'Dinajpur Sadar',
            nameBn: 'দিনাজপুর সদর',
            isActive: true,
            areas: [
              { id: 'ar-kalitola', nameEn: 'Kalitola', nameBn: 'কালীতলা', isActive: true },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'div-mymensingh',
    nameEn: 'Mymensingh',
    nameBn: 'ময়মনসিংহ',
    isActive: true,
    districts: [
      {
        id: 'dist-mymensingh',
        nameEn: 'Mymensingh',
        nameBn: 'ময়মনসিংহ',
        isActive: true,
        upazilas: [
          {
            id: 'upz-mym-sadar',
            nameEn: 'Mymensingh Sadar',
            nameBn: 'ময়মনসিংহ সদর',
            isActive: true,
            areas: [
              { id: 'ar-ganginarpar', nameEn: 'Ganginarpar', nameBn: 'গাঙ্গিনাপাড়', isActive: true },
              { id: 'ar-charpara', nameEn: 'Charpara More', nameBn: 'চরপাড়া মোড়', isActive: true },
            ],
          },
        ],
      },
      {
        id: 'dist-jamalpur',
        nameEn: 'Jamalpur',
        nameBn: 'জামালপুর',
        isActive: true,
        upazilas: [
          {
            id: 'upz-jamalpur-sadar',
            nameEn: 'Jamalpur Sadar',
            nameBn: 'জামালপুর সদর',
            isActive: true,
            areas: [
              { id: 'ar-faujdar-more', nameEn: 'Faujdar More', nameBn: 'ফৌজদার মোড়', isActive: true },
            ],
          },
        ],
      },
    ],
  },
];
