import React from 'react';
import { Map as MapIcon, Info } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import InteractiveLeafletMap from '../components/common/InteractiveLeafletMap';

// Verified Locations for Interactive Map Pins
const locations = [
    { id: '1', name: "Calangute Beach", lat: 15.5494, lng: 73.7535, subtitle: "Beach", link: "/beaches/north-goa/calangute" },
    { id: '2', name: "Baga Beach", lat: 15.5553, lng: 73.7517, subtitle: "Beach", link: "/beaches/north-goa/baga" },
    { id: '3', name: "Dudhsagar Falls", lat: 15.3144, lng: 74.3143, subtitle: "Waterfall", link: "/destination/waterfall/1" },
    { id: '4', name: "Basilica of Bom Jesus", lat: 15.5009, lng: 73.9116, subtitle: "Heritage", link: "/destination/church/1" },
    { id: '5', name: "Fort Aguada", lat: 15.4920, lng: 73.7737, subtitle: "Heritage", link: "/destinations" },
    { id: '6', name: "Anjuna & Artisan Market", lat: 15.5844, lng: 73.7432, subtitle: "Market", link: "/marketplace" },
    { id: '7', name: "Chapora Fort", lat: 15.6056, lng: 73.7378, subtitle: "Heritage", link: "/destinations" },
    { id: '8', name: "Palolem Beach", lat: 15.0100, lng: 74.0200, subtitle: "Beach", link: "/beaches/south-goa/palolem" },
    { id: '9', name: "Shanta Durga Temple", lat: 15.3992, lng: 73.9934, subtitle: "Temple", link: "/destination/temple/1" },
    { id: '10', name: "Tito's Lane", lat: 15.5540, lng: 73.7515, subtitle: "Nightlife", link: "/nightlife" }
];

const MapExplorer: React.FC = () => {
    const navigate = useNavigate();
    return (
        <div className="min-h-screen bg-gray-50 pt-16">
            {/* Header */}
            <div className="bg-white shadow border-b py-6 px-4">
                <div className="max-w-7xl mx-auto flex items-center space-x-3">
                    <MapIcon className="h-8 w-8 text-blue-600" />
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Interactive Map</h1>
                        <p className="text-gray-500 text-sm">Discover Goa's gems</p>
                    </div>
                </div>
            </div>

            {/* Map Container - Explicit Height */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 h-[calc(100vh-200px)] min-h-[500px]">
                <div className="w-full h-full rounded-xl overflow-hidden shadow-lg border border-gray-200 bg-gray-100 z-0 relative">
                    <InteractiveLeafletMap
                        center={[15.4, 74.0]}
                        zoom={10}
                        className="w-full h-full"
                        markers={locations}
                        onMarkerLinkClick={(path) => navigate(path)}
                    />
                </div>

                {/* Legend / Info */}
                <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-white p-6 rounded-xl shadow-md border border-gray-100">
                        <div className="flex items-center space-x-3 mb-3">
                            <Info className="h-6 w-6 text-blue-500" />
                            <h3 className="font-semibold text-gray-900">How to use</h3>
                        </div>
                        <p className="text-gray-600 text-sm">
                            Zoom in and out with mouse wheel. Click on any marker to see details.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MapExplorer;
