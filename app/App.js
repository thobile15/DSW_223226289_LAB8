
import React, {useEffect, useState, createContext, useContext, useRef} from 'react';
import { SafeAreaView, View, Text, FlatList, TouchableOpacity, TextInput, Button, Alert, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, onSnapshot, addDoc, deleteDoc, setDoc, getDoc, query, orderBy } from 'firebase/firestore';
import { db } from "./firebaseconfig";


const firebaseConfig = {
    apiKey: "AIzaSyCSBnpuEfkvuDeQvT2WBwQBICfX8QmpPQI",
    authDomain: "gradedlab8-903d2.firebaseapp.com",
    projectId: "gradedlab8-903d2",
    storageBucket: "gradedlab8-903d2.firebasestorage.app",
    messagingSenderId: "864519328743",
    appId: "1:864519328743:web:ec92ad78f9993cdd8f2342",
    measurementId: "G-1JNNEZWQLN"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const SelectedProjectContext = createContext();
const useSelectedProject = () => useContext(SelectedProjectContext);

function SelectedProjectProvider({children}){
  const [selectedProject, setSelectedProject] = useState(null);
  return (
    <SelectedProjectContext.Provider value={{selectedProject, setSelectedProject}}>
      {children}
    </SelectedProjectContext.Provider>
  );
}

function ProjectsScreen({navigation}){
  const [projects, setProjects] = useState([]);
  const tasksCountRefs = useRef({}); 

  useEffect(()=>{
   
    const projectsCol = collection(db, 'projects');
    const unsub = onSnapshot(projectsCol, snapshot => {
      const newProjects = [];
      snapshot.forEach(docSnap => {
        newProjects.push({ id: docSnap.id, ...docSnap.data(), tasksCount: 0 });
      });

      setProjects(prev => {
    
        const map = {};
        prev.forEach(p => { map[p.id] = p.tasksCount ?? 0 });
        return newProjects.map(p => ({ ...p, tasksCount: map[p.id] ?? p.tasksCount ?? 0 }));
      });

    
      const newIds = newProjects.map(p=>p.id);

      Object.keys(tasksCountRefs.current).forEach(pid => {
        if(!newIds.includes(pid)){
          const unsubFn = tasksCountRefs.current[pid];
          if(unsubFn) unsubFn();
          delete tasksCountRefs.current[pid];
        }
      });

      newProjects.forEach(p=>{
        if(!tasksCountRefs.current[p.id]){
          const tasksCol = collection(db, 'projects', p.id, 'tasks');
          const unsubTasks = onSnapshot(tasksCol, ts => {
            const count = ts.size;
            setProjects(prev => prev.map(pr => pr.id === p.id ? { ...pr, tasksCount: count } : pr));
          }, err => {
            console.warn('tasks listener err', err);
          });
          tasksCountRefs.current[p.id] = unsubTasks;
        }
      });

    }, err=>console.warn('projects listener err', err));

    return ()=>{
      unsub();
      
      Object.values(tasksCountRefs.current).forEach(u=>u && u());
      tasksCountRefs.current = {};
    };
  },[]);

  const { setSelectedProject } = useSelectedProject();

  const openTasks = (project) => {
    setSelectedProject(project);
    navigation.navigate('Tasks', { projectId: project.id });
  };

  const renderItem = ({item}) => (
    <TouchableOpacity style={styles.projectCard} onPress={()=>openTasks(item)}>
      <Text style={styles.projectName}>{item.name}</Text>
      <Text style={styles.taskCount}>{item.tasksCount} task{item.tasksCount === 1 ? '' : 's'}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={{flex:1}}>
      <View style={{padding:16}}>
        <Text style={{fontSize:20, fontWeight:'700'}}>Projects</Text>
      </View>
      <FlatList
        data={projects}
        keyExtractor={item=>item.id}
        renderItem={renderItem}
        contentContainerStyle={{padding:16}}
        ListEmptyComponent={<Text style={{padding:16}}>No projects found in Firebase.</Text>}
      />
    </SafeAreaView>
  );
}

function TasksScreen({navigation, route}){
  const { selectedProject, setSelectedProject } = useSelectedProject();
  const projectId = route.params?.projectId ?? selectedProject?.id;
  const [project, setProject] = useState(selectedProject);
  const [tasks, setTasks] = useState([]);
  const [newTaskText, setNewTaskText] = useState('');

  useEffect(()=>{
    let mounted = true;
    if(!projectId){
     
      return;
    }

  
    const projectDocRef = doc(db, 'projects', projectId);
    const unsubProjectDoc = onSnapshot(projectDocRef, docSnap => {
      if(!docSnap.exists()){
        
        Alert.alert('Project deleted', 'This project was deleted. You will be returned to Projects list.');
        navigation.navigate('Projects');
        setSelectedProject(null);
        return;
      }
      const data = { id: docSnap.id, ...docSnap.data() };
      if(mounted) {
        setProject(data);
       
        setSelectedProject(prev => prev?.id === data.id ? prev : data);
      }
    });

   
    const tasksColRef = collection(db, 'projects', projectId, 'tasks');
    const unsubTasks = onSnapshot(tasksColRef, qSnap => {
      const arr = [];
      qSnap.forEach(ts => arr.push({ id: ts.id, ...ts.data() }));
      if(mounted) setTasks(arr);
    });

    return ()=>{
      mounted = false;
      unsubProjectDoc();
      unsubTasks();
    };
  }, [projectId]);

  const addTask = async () => {
    if(!newTaskText.trim()) return;
    try{
      const tasksColRef = collection(db, 'projects', projectId, 'tasks');
      await addDoc(tasksColRef, { title: newTaskText.trim(), createdAt: new Date() });
      setNewTaskText('');
    }catch(err){
      console.error('addTask err', err);
      Alert.alert('Error', 'Could not add task.');
    }
  };

  const deleteTask = async (taskId) => {
    try{
      const taskDocRef = doc(db, 'projects', projectId, 'tasks', taskId);
      await deleteDoc(taskDocRef);
    }catch(err){
      console.error('deleteTask err', err);
      Alert.alert('Error', 'Could not delete task.');
    }
  };

  if(!projectId){
    return (
      <SafeAreaView style={{flex:1,justifyContent:'center',alignItems:'center'}}>
        <Text>No project selected.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{flex:1}}>
      <View style={{padding:16}}>
        <Text style={{fontSize:20, fontWeight:'700'}}>Tasks for: {project?.name ?? '...'}</Text>
      </View>

      <View style={{paddingHorizontal:16}}>
        <TextInput
          placeholder="New task title"
          value={newTaskText}
          onChangeText={setNewTaskText}
          style={styles.input}
        />
        <Button title="Add Task" onPress={addTask} />
      </View>

      <FlatList
        data={tasks}
        keyExtractor={item=>item.id}
        contentContainerStyle={{padding:16}}
        ListEmptyComponent={<Text style={{paddingTop:24}}>No tasks found for this project.</Text>}
        renderItem={({item})=> (
          <View style={styles.taskCard}>
            <Text style={{flex:1}}>{item.title}</Text>
            <TouchableOpacity onPress={()=>deleteTask(item.id)}>
              <Text style={{color:'red'}}>Delete</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </SafeAreaView>
  );
}


const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function ProjectsStack(){
  return (
    <Stack.Navigator>
      <Stack.Screen name="Projects" component={ProjectsScreen} />
      <Stack.Screen name="Tasks" component={TasksScreen} />
    </Stack.Navigator>
  );
}

export default function App(){
  return (
    <SelectedProjectProvider>
      <NavigationContainer>
        <Tab.Navigator screenOptions={{headerShown:false}}>
          <Tab.Screen name="ProjectsTab" component={ProjectsStack} options={{title:'Projects'}} />
        </Tab.Navigator>
      </NavigationContainer>
    </SelectedProjectProvider>
  );
}

const styles = StyleSheet.create({
  projectCard: {
    padding:16,
    backgroundColor:'#fff',
    borderRadius:8,
    marginBottom:12,
    elevation:2,
    flexDirection:'row',
    justifyContent:'space-between',
    alignItems:'center'
  },
  projectName: { fontSize:16, fontWeight:'600' },
  taskCount: { fontSize:14, color:'#555' },
  input: {
    borderWidth:1,
    borderColor:'#ddd',
    padding:8,
    borderRadius:6,
    marginBottom:8
  },
  taskCard: {
    padding:12,
    backgroundColor:'#fff',
    borderRadius:6,
    marginBottom:8,
    flexDirection:'row',
    alignItems:'center'
  }
});

//

