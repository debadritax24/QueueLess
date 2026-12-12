import FeaturesSectionDemo from '@/components/features-section-demo-2';
import { BlogAndCtaSection } from '@/components/landing/blog-cta-section';
import { FaqSection } from '@/components/landing/faq-section';
import { FeatureTrioSection } from '@/components/landing/feature-trio-section';
import { HeroSection } from '@/components/landing/hero-section';
import { PricingSection } from '@/components/landing/pricing-section';
import { SecurityMetricsSection } from '@/components/landing/security-metrics-section';
import { SmartInsightsSection } from '@/components/landing/smart-insights-section';
import { TestimonialsCarouselSection } from '@/components/landing/testimonials-carousel-section';

export default function LandingPage() {
  return (
    <div>
      <HeroSection />
      <FeatureTrioSection />
      <FeaturesSectionDemo />
      <SmartInsightsSection />
      <SecurityMetricsSection />
      <TestimonialsCarouselSection />
      <PricingSection />
      <FaqSection />
      <BlogAndCtaSection />
    </div>
  );
}
