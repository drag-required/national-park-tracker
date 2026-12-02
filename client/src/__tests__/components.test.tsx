import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AppConfig, ParkWithVisits, StatsResponse } from '@national-park-tracker/shared';
import { ParksView } from '../components/ParksView';
import { StatsView } from '../components/StatsView';
import { VisitModal } from '../components/VisitModal';

const mockConfig: AppConfig = {
  appTitle: 'National Park Tracker',
  authEnabled: false,
  publicReadOnly: true,
  mapStyleLightUrl: 'https://tiles.openfreemap.org/styles/positron',
  mapStyleDarkUrl: 'https://tiles.openfreemap.org/styles/dark',
  travelers: ['Alex', 'Jordan'],
};

const mockParks: ParkWithVisits[] = [
  {
    id: 'us-yose',
    code: 'YOSE',
    name: 'Yosemite National Park',
    designation: 'National Park',
    countryCode: 'US',
    countryName: 'United States',
    stateCodes: ['US-CA'],
    stateNames: ['California'],
    region: 'Pacific West',
    latitude: 37.8651,
    longitude: -119.5383,
    establishedYear: 1890,
    areaSqKm: 3082.7,
    officialUrl: 'https://www.nps.gov/yose/',
    isCustom: false,
    bucketList: false,
    bucketListNotes: '',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    visits: [
      {
        id: 'v1',
        parkId: 'us-yose',
        companions: 'together',
        startDate: '2024-06-15',
        endDate: '2024-06-18',
        season: 'Summer',
        favoriteSpot: 'Mist Trail',
        rating: 5,
        notes: 'Amazing granite cliffs',
        createdAt: '2024-06-20T00:00:00Z',
        updatedAt: '2024-06-20T00:00:00Z',
      },
    ],
    status: 'together',
    visitCount: 1,
    togetherVisitCount: 1,
    soloVisitCount: 0,
    latestVisitDate: '2024-06-15',
    highestRating: 5,
  },
  {
    id: 'ca-banf',
    code: 'banff',
    name: 'Banff National Park',
    designation: 'National Park',
    countryCode: 'CA',
    countryName: 'Canada',
    stateCodes: ['CA-AB'],
    stateNames: ['Alberta'],
    region: 'Western Canada',
    latitude: 51.4968,
    longitude: -115.9281,
    establishedYear: 1885,
    areaSqKm: 6641,
    officialUrl: 'https://parks.canada.ca/pn-np/ab/banff',
    isCustom: false,
    bucketList: true,
    bucketListNotes: '',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    visits: [],
    status: 'bucket_list',
    visitCount: 0,
    togetherVisitCount: 0,
    soloVisitCount: 0,
    latestVisitDate: null,
    highestRating: null,
  },
];

describe('Client components', () => {
  it('filters ParksView and switches to Trip Logbook', async () => {
    const user = userEvent.setup();
    render(
      <ParksView
        parks={mockParks}
        config={mockConfig}
        canEdit={true}
        onOpenParkDetail={vi.fn()}
        onLogVisit={vi.fn()}
        onEditVisit={vi.fn()}
        onToggleBucketList={vi.fn(async () => {})}
        onOpenCustomPark={vi.fn()}
      />,
    );

    expect(screen.getByText('Yosemite National Park')).toBeInTheDocument();
    expect(screen.getByText('Banff National Park')).toBeInTheDocument();

    await user.type(screen.getByTestId('parks-search-input'), 'Banff');
    expect(screen.queryByText('Yosemite National Park')).not.toBeInTheDocument();
    expect(screen.getByText('Banff National Park')).toBeInTheDocument();

    await user.clear(screen.getByTestId('parks-search-input'));
    await user.click(screen.getByTestId('subtab-logbook'));
    expect(screen.getByText(/Mist Trail/)).toBeInTheDocument();
  });

  it('submits VisitModal with selected companions and rating', async () => {
    const user = userEvent.setup();
    const onSaveCreate = vi.fn(async () => {});
    const onClose = vi.fn();

    render(
      <VisitModal
        parks={mockParks}
        initialPark={mockParks[1]}
        editingVisit={null}
        config={mockConfig}
        onSaveCreate={onSaveCreate}
        onSaveUpdate={vi.fn(async () => {})}
        onClose={onClose}
      />,
    );

    await user.click(screen.getByTestId('companions-together'));
    expect(screen.getByTestId('companions-solo_1')).toHaveTextContent('Alex (Solo)');
    expect(screen.getByTestId('companions-solo_2')).toHaveTextContent('Jordan (Solo)');

    await user.type(screen.getByTestId('visit-favorite-spot'), 'Lake Louise');
    await user.click(screen.getByTestId('rating-5'));
    await user.click(screen.getByTestId('visit-save-btn'));

    expect(onSaveCreate).toHaveBeenCalledWith(
      'ca-banf',
      expect.objectContaining({
        companions: 'together',
        favoriteSpot: 'Lake Louise',
        rating: 5,
      }),
    );
  });

  it('hides companion selector and submits together in single-traveler mode', async () => {
    const user = userEvent.setup();
    const onSaveCreate = vi.fn(async () => {});

    const singleConfig: AppConfig = {
      ...mockConfig,
      travelers: ['Alex'],
    };

    const { rerender } = render(
      <VisitModal
        parks={mockParks}
        initialPark={mockParks[1]}
        editingVisit={null}
        config={singleConfig}
        onSaveCreate={onSaveCreate}
        onSaveUpdate={vi.fn(async () => {})}
        onClose={vi.fn()}
      />,
    );

    expect(screen.queryByTestId('companions-together')).not.toBeInTheDocument();

    rerender(
      <VisitModal
        parks={mockParks}
        initialPark={mockParks[1]}
        editingVisit={null}
        config={{ ...mockConfig, travelers: [] }}
        onSaveCreate={onSaveCreate}
        onSaveUpdate={vi.fn(async () => {})}
        onClose={vi.fn()}
      />,
    );

    expect(screen.queryByTestId('companions-together')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('visit-save-btn'));
    expect(onSaveCreate).toHaveBeenCalledWith(
      'ca-banf',
      expect.objectContaining({
        companions: 'together',
      }),
    );
  });

  it('renders StatsView progress metrics', () => {
    const stats: StatsResponse = {
      usTogetherCount: 1,
      usAnyCount: 1,
      usTotal: 64,
      caTogetherCount: 0,
      caAnyCount: 0,
      caTotal: 48,
      naTogetherCount: 1,
      naAnyCount: 1,
      naTotal: 112,
      customParksCount: 0,
      customTogetherCount: 0,
      bucketListCount: 1,
      totalTrips: 1,
      togetherTrips: 1,
      totalParkDays: 4,
      statesVisitedTogetherCount: 1,
      provincesVisitedTogetherCount: 0,
      byRegion: [
        { region: 'Pacific West', countryCode: 'US', togetherCount: 1, anyCount: 1, totalCount: 13 },
      ],
      byStateProvince: [
        { code: 'US-CA', name: 'California', countryCode: 'US', togetherCount: 1, anyCount: 1, totalCount: 9 },
      ],
      bySeason: [{ season: 'Summer', trips: 1 }],
      byYear: [{ year: '2024', trips: 1, togetherTrips: 1 }],
      topRatedParks: [{ parkId: 'us-yose', name: 'Yosemite National Park', countryCode: 'US', rating: 5, visitCount: 1 }],
      mostVisitedParks: [{ parkId: 'us-yose', name: 'Yosemite National Park', countryCode: 'US', visitCount: 1, togetherVisitCount: 1 }],
    };

    render(<StatsView stats={stats} config={mockConfig} />);
    expect(screen.getByTestId('stat-us-together')).toHaveTextContent('1 / 64');
    expect(screen.getByTestId('stat-ca-together')).toHaveTextContent('0 / 48');
    expect(screen.getByText('California')).toBeInTheDocument();
  });
});
