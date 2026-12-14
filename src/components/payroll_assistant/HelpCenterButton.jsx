import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button, Drawer, Grid, Tooltip } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import HelpCenterPanel from './HelpCenterPanel';

// Top-bar "?" (or F1) — the Help Center in a side panel on any page, for every
// signed-in user: the topics about the page you are on first, then search and
// browse. The backend shows each user only the topics their permissions allow.
// Open while on the page it was opened on: following a step's link closes it.
const HelpCenterButton = () => {
  const { pathname } = useLocation();
  const screens = Grid.useBreakpoint();
  const [openOn, setOpenOn] = useState(null);
  const open = openOn === pathname;

  // F1 opens help, as in most desktop business software
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'F1') {
        e.preventDefault();
        setOpenOn(pathname);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pathname]);

  return (
    <>
      <Tooltip title='Help (F1)'>
        <Button className='app-navbar__icon-btn' type='text' aria-label='Help' icon={<QuestionCircleOutlined />} onClick={() => setOpenOn(pathname)} />
      </Tooltip>
      <Drawer
        keyboard={false}
        title='Help'
        extra={<Link to='/help' onClick={() => setOpenOn(null)}>Help Center</Link>}
        open={open}
        onClose={() => setOpenOn(null)}
        size={screens.md ? 520 : '100%'}
        destroyOnHidden
      >
        <HelpCenterPanel pathname={pathname} onNavigate={() => setOpenOn(null)} />
      </Drawer>
    </>
  );
};

export default HelpCenterButton;
