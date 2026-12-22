import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

const resources = {
  en: {
    translation: {
      nav: {
        home: 'Home',
        rentals: 'Rentals',
        tours: 'Tours',
        guides: 'Local Guides',
        destinations: 'Destinations',
        marketplace: 'Artisans',
        nightlife: 'Explore & Dining',
        about: 'About',
        contact: 'Contact',
        partnerWithUs: 'Partner With Us'
      },
      common: {
        sendEnquiry: 'Send Direct Enquiry',
        reportIssue: 'Report Listing',
        womenLed: 'Women-Led / SHG',
        allTalukas: 'All 12 Talukas'
      }
    }
  },
  kok: {
    translation: {
      nav: {
        home: 'घर',
        rentals: 'गाड्यो भाड्यार',
        tours: 'गोंय भोंवडी',
        guides: 'थळावे मार्गदर्शक',
        destinations: 'थळां',
        marketplace: 'हस्तकला बाजार',
        nightlife: 'जेवण आनी थळां',
        about: 'आमचे विशीं',
        contact: 'संपर्क',
        partnerWithUs: 'व्यवसाय नोंदणी'
      },
      common: {
        sendEnquiry: 'थेट चौकशी धाडात',
        reportIssue: 'तक्रार नोंदयात',
        womenLed: 'महिला / बचत गट',
        allTalukas: 'सगळे १२ तालुके'
      }
    }
  },
  mr: {
    translation: {
      nav: {
        home: 'मुख्यपृष्ठ',
        rentals: 'वाहने भाड्याने',
        tours: 'सहली',
        guides: 'स्थानिक मार्गदर्शक',
        destinations: 'पर्यटन स्थळे',
        marketplace: 'हस्तकला बाजार',
        nightlife: 'भोजन व ठिकाणे',
        about: 'आमच्याबद्दल',
        contact: 'संपर्क',
        partnerWithUs: 'व्यवसाय नोंदणी'
      },
      common: {
        sendEnquiry: 'थेट चौकशी पाठवा',
        reportIssue: 'तक्रार नोंदवा',
        womenLed: 'महिला बचत गट',
        allTalukas: 'सर्व १२ तालुके'
      }
    }
  },
  hi: {
    translation: {
      nav: {
        home: 'होम',
        rentals: 'वाहन किराया',
        tours: 'टूर्स',
        guides: 'स्थानीय गाइड',
        destinations: 'पर्यटन स्थल',
        marketplace: 'कारीगर बाजार',
        nightlife: 'भोजन और स्थान',
        about: 'हमारे बारे में',
        contact: 'संपर्क',
        partnerWithUs: 'बिज़नेस जोड़ें'
      },
      common: {
        sendEnquiry: 'सीधी पूछताछ भेजें',
        reportIssue: 'शिकायत दर्ज करें',
        womenLed: 'महिला संचालित',
        allTalukas: 'सभी 12 तालुके'
      }
    }
  }
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage']
    }
  });

export default i18n;
