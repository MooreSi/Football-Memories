import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithProviders, stubFetch } from '../../test/render';
import { TaggedPlayerPicker } from './TaggedPlayerPicker';
afterEach(()=>vi.unstubAllGlobals());
it('explicitly selects an existing video code without guessing other player tags',async()=>{
 stubFetch({'/api/players/tagged-codes':[{name:'Sam Example',moments:3,matches:1},{name:'Goal',moments:2,matches:1}],'/api/players/from-tag':{player_id:7},'http://127.0.0.1:8766/library':[]});
 renderWithProviders(<TaggedPlayerPicker/>);
 await screen.findByRole('option',{name:'Sam Example'});
 await userEvent.setup().selectOptions(screen.getByLabelText('Player from video tags'),'Sam Example');
 await userEvent.setup().click(screen.getByRole('button',{name:'Choose tagged player'}));
 const call=vi.mocked(fetch).mock.calls.find(c=>c[0]==='/api/players/from-tag');
 expect(JSON.parse(String(call?.[1]?.body))).toEqual({category:'Sam Example'});
});

// Owner request 4 December 2026: the picker lists players only, each once under the
// spelling tagged in the most matches. Made-up names.
it('lists only players, each spelling of one player once',async()=>{
 const m=(id:string,...codes:string[])=>({id,title:'U11 v Town',age_group:'U11',capture_key:id,moments:codes.map((c,i)=>({id:`${id}${i}`,category:c,time_s:i,duration_s:5}))});
 stubFetch({'/api/players/tagged-codes':[{name:'SAMMY EXAMPEL',moments:3,matches:1},{name:'OPPOSITION CORNER',moments:2,matches:1}],'/api/players/from-tag':{player_id:7},
  'http://127.0.0.1:8766/library':[m('a','SAMMY EXAMPLE','GOAL'),m('b','SAMMY EXAMPLE','JO OTHER','PERIOD START'),m('c','SAMMY EXAMPEL','ASTON VILLA CHANCE')]});
 renderWithProviders(<TaggedPlayerPicker/>);
 await screen.findByRole('option',{name:'Jo Other'});
 expect(screen.getAllByRole('option').map(o=>o.textContent)).toEqual(['Select a tagged name…','Jo Other','Sammy Example']);
});
