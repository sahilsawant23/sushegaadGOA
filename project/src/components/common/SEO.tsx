import React, { useEffect } from 'react';

interface SEOProps {
  title?: string;
  description?: string;
  keywords?: string;
  ogImage?: string;
  canonicalPath?: string;
  structuredData?: Record<string, unknown> | null;
}

const SEO: React.FC<SEOProps> = ({
  title = 'Sushegaad GOA - Discover Paradise & Local Experiences',
  description = 'Explore pristine Goa beaches, verified local guides, authentic shacks, self-drive vehicle rentals, and curated tour packages with Sushegaad GOA.',
  keywords = 'Goa travel, Goa beach rentals, self-drive car rental Goa, Goa tour packages, Sushegaad Goa, Goa local guides, Goa shacks',
  ogImage = '/og-image.jpg',
  canonicalPath,
  structuredData = null,
}) => {
  useEffect(() => {
    const fullTitle = title.includes('Sushegaad GOA') ? title : `${title} | Sushegaad GOA`;
    document.title = fullTitle;

    // Update meta tags
    const updateMetaTag = (name: string, content: string, isProperty = false) => {
      const selector = isProperty ? `meta[property="${name}"]` : `meta[name="${name}"]`;
      let element = document.querySelector(selector);
      if (!element) {
        element = document.createElement('meta');
        if (isProperty) {
          element.setAttribute('property', name);
        } else {
          element.setAttribute('name', name);
        }
        document.head.appendChild(element);
      }
      element.setAttribute('content', content);
    };

    updateMetaTag('description', description);
    updateMetaTag('keywords', keywords);
    updateMetaTag('og:title', fullTitle, true);
    updateMetaTag('og:description', description, true);
    updateMetaTag('og:image', ogImage, true);
    updateMetaTag('twitter:card', 'summary_large_image', true);

    if (canonicalPath) {
      let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!canonicalLink) {
        canonicalLink = document.createElement('link');
        canonicalLink.rel = 'canonical';
        document.head.appendChild(canonicalLink);
      }
      canonicalLink.href = `${window.location.origin}${canonicalPath}`;
    }

    const scriptId = 'seo-structured-data';
    const existingScript = document.getElementById(scriptId);
    if (structuredData) {
      const scriptEl = existingScript || document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.setAttribute('type', 'application/ld+json');
      scriptEl.textContent = JSON.stringify(structuredData);
      if (!existingScript) document.head.appendChild(scriptEl);
    } else if (existingScript) {
      existingScript.remove();
    }

  }, [title, description, keywords, ogImage, canonicalPath, structuredData]);

  return null;
};

export default SEO;
